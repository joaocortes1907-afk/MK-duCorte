import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createPublicAppointmentSchema } from "@/lib/validators";
import { generateAvailableSlots, hasScheduleConflict } from "@/domain/slots";
import { ACTIVE_OCCUPYING_STATUSES } from "@/domain/types";
import {
  getDayOfWeek,
  getShopDayBounds,
  parseShopDateTime,
  toShopDateString,
  addDaysToDateString,
} from "@/lib/timezone";
import { generateBookingCode } from "@/lib/booking-code";
import { getClientSession } from "@/lib/client-auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

class BookingError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
  }
}

function isSerializationConflict(error: unknown): boolean {
  return (
    (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") ||
    (typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === "P2034")
  );
}

async function runSerializableTransaction<T>(
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
  maxRetries = 2
): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await prisma.$transaction(fn, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (isSerializationConflict(error) && attempt < maxRetries) {
        attempt += 1;
        continue;
      }
      throw error;
    }
  }
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`appointments-create:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Muitas tentativas de agendamento. Tente novamente em alguns minutos." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
      );
    }

    const body = await request.json();
    const parsed = createPublicAppointmentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Dados inválidos.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const { serviceIds, barberId: rawBarberId, date, time, clientName, clientPhone } = parsed.data;
    const requestedBarberId =
      rawBarberId && rawBarberId.trim() !== "" && rawBarberId.trim() !== "ANY"
        ? rawBarberId.trim()
        : null;
    const now = new Date();
    const todayStr = toShopDateString(now);
    const maxDateStr = addDaysToDateString(todayStr, 30);

    if (date < todayStr || date > maxDateStr) {
      return NextResponse.json(
        { error: "Agendamentos permitidos apenas entre hoje e os próximos 30 dias." },
        { status: 400 }
      );
    }

    const uniqueIds = Array.from(new Set(serviceIds));
    const dayOfWeek = getDayOfWeek(date);
    const { start: dayStart, end: dayEnd } = getShopDayBounds(date);

    const clientSession = await getClientSession();
    const clientId = clientSession?.clientId ?? null;

    const created = await runSerializableTransaction(async (tx) => {
      const settings = await tx.shopSettings.findUnique({ where: { id: "default" } });
      if (settings?.isEmergencyClosed) {
        throw new BookingError(
          settings.emergencyReason
            ? `A barbearia está temporariamente fechada: ${settings.emergencyReason}`
            : "A barbearia está temporariamente fechada por imprevisto.",
          409
        );
      }

      const services = await tx.service.findMany({
        where: { id: { in: uniqueIds }, isActive: true },
      });

      if (services.length !== uniqueIds.length) {
        throw new BookingError("Um ou mais serviços selecionados não estão disponíveis.", 400);
      }

      const totalCents = services.reduce((acc, s) => acc + s.priceCents, 0);
      const totalDurationMin = services.reduce((acc, s) => acc + s.durationMin, 0);

      const schedule = await tx.businessHours.findUnique({ where: { dayOfWeek } });
      if (!schedule || !schedule.isOpen) {
        throw new BookingError("A barbearia não funciona neste dia.", 409);
      }

      const startAt = parseShopDateTime(date, time);
      const endAt = new Date(startAt.getTime() + totalDurationMin * 60 * 1000);

      let selectedBarber: { id: string; name: string } | null = null;

      if (requestedBarberId) {
        const barber = await tx.barber.findFirst({
          where: { id: requestedBarberId, isActive: true },
          select: { id: true, name: true },
        });
        if (!barber) {
          throw new BookingError("Barbeiro não encontrado ou indisponível.", 404);
        }

        const [existingAppointments, existingBlocks] = await Promise.all([
          tx.appointment.findMany({
            where: {
              barberId: barber.id,
              status: { in: [...ACTIVE_OCCUPYING_STATUSES] },
              startAt: { lt: dayEnd },
              endAt: { gt: dayStart },
            },
            select: { startAt: true, endAt: true, status: true },
          }),
          tx.timeBlock.findMany({
            where: {
              barberId: barber.id,
              startAt: { lt: dayEnd },
              endAt: { gt: dayStart },
            },
            select: { startAt: true, endAt: true },
          }),
        ]);

        const validSlots = generateAvailableSlots({
          dateStr: date,
          durationMin: totalDurationMin,
          schedule,
          appointments: existingAppointments,
          timeBlocks: existingBlocks,
          now,
          isEmergencyClosed: false,
        });

        const isSlotValid = validSlots.some((slot) => slot.time === time);
        const hasConflict = hasScheduleConflict(
          { startAt, endAt },
          existingAppointments,
          existingBlocks
        );

        if (!isSlotValid || hasConflict) {
          throw new BookingError(
            "Este horário acabou de ser ocupado ou não está mais disponível. Escolha outro horário.",
            409
          );
        }

        selectedBarber = barber;
      } else {
        const activeBarbers = await tx.barber.findMany({
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          select: { id: true, name: true, sortOrder: true },
        });

        if (activeBarbers.length === 0) {
          throw new BookingError("Nenhum barbeiro disponível no momento.", 500);
        }

        const activeBarberIds = activeBarbers.map((b) => b.id);
        const [allAppointments, allBlocks, dailyCounts] = await Promise.all([
          tx.appointment.findMany({
            where: {
              barberId: { in: activeBarberIds },
              status: { in: [...ACTIVE_OCCUPYING_STATUSES] },
              startAt: { lt: dayEnd },
              endAt: { gt: dayStart },
            },
            select: { barberId: true, startAt: true, endAt: true, status: true },
          }),
          tx.timeBlock.findMany({
            where: {
              barberId: { in: activeBarberIds },
              startAt: { lt: dayEnd },
              endAt: { gt: dayStart },
            },
            select: { barberId: true, startAt: true, endAt: true },
          }),
          tx.appointment.groupBy({
            by: ["barberId"],
            where: {
              barberId: { in: activeBarberIds },
              startAt: { gte: dayStart, lt: dayEnd },
              status: { in: ["CONFIRMED", "IN_CHAIR", "COMPLETED"] },
            },
            _count: { _all: true },
          }),
        ]);

        // First validate basic schedule constraints (expediente, almoço, antecedência 30 min)
        const baseSlots = generateAvailableSlots({
          dateStr: date,
          durationMin: totalDurationMin,
          schedule,
          appointments: [],
          timeBlocks: [],
          now,
          isEmergencyClosed: false,
        });

        if (!baseSlots.some((slot) => slot.time === time)) {
          throw new BookingError(
            "Este horário não está disponível dentro do expediente. Escolha outro horário.",
            409
          );
        }

        const dailyLoadByBarber = new Map(
          dailyCounts.map((entry) => [entry.barberId, entry._count._all])
        );

        const sortedBarbers = [...activeBarbers].sort((a, b) => {
          const loadA = dailyLoadByBarber.get(a.id) ?? 0;
          const loadB = dailyLoadByBarber.get(b.id) ?? 0;
          if (loadA !== loadB) return loadA - loadB;
          return a.sortOrder - b.sortOrder;
        });

        for (const barber of sortedBarbers) {
          const barberAppointments = allAppointments.filter((a) => a.barberId === barber.id);
          const barberBlocks = allBlocks.filter((tb) => tb.barberId === barber.id);
          const hasConflict = hasScheduleConflict(
            { startAt, endAt },
            barberAppointments,
            barberBlocks
          );
          if (!hasConflict) {
            selectedBarber = { id: barber.id, name: barber.name };
            break;
          }
        }

        if (!selectedBarber) {
          throw new BookingError(
            "Todos os barbeiros já estão ocupados nesse horário. Escolha outro horário.",
            409
          );
        }
      }

      let bookingCode = generateBookingCode();
      for (let attempt = 0; attempt < 5; attempt++) {
        const dup = await tx.appointment.findUnique({ where: { bookingCode } });
        if (!dup) break;
        bookingCode = generateBookingCode();
      }

      const appt = await tx.appointment.create({
        data: {
          bookingCode,
          barberId: selectedBarber.id,
          clientId,
          clientName,
          clientPhone,
          startAt,
          endAt,
          totalCents,
          totalDurationMin,
          status: "CONFIRMED",
          source: "ONLINE",
          services: {
            create: services.map((s) => ({
              serviceId: s.id,
              serviceName: s.name,
              priceCents: s.priceCents,
              durationMin: s.durationMin,
            })),
          },
        },
        include: {
          services: true,
          barber: { select: { id: true, name: true } },
        },
      });

      return {
        ...appt,
        barberName: selectedBarber.name,
      };
    });

    return NextResponse.json({ appointment: created }, { status: 201 });
  } catch (error) {
    if (error instanceof BookingError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (isSerializationConflict(error)) {
      return NextResponse.json(
        { error: "Este horário acabou de ser ocupado. Por favor, tente novamente." },
        { status: 409 }
      );
    }
    console.error("POST /api/appointments error:", error);
    return NextResponse.json({ error: "Erro ao confirmar agendamento." }, { status: 500 });
  }
}
