import { NextRequest, NextResponse } from "next/server";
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

class BookingError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
  }
}

export async function POST(request: NextRequest) {
  try {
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

    const { serviceIds, date, time, clientName, clientPhone } = parsed.data;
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

    const created = await prisma.$transaction(async (tx) => {
      const settings = await tx.shopSettings.findUnique({ where: { id: "default" } });
      if (settings?.isEmergencyClosed) {
        throw new BookingError(
          settings.emergencyReason
            ? `A barbearia está temporariamente fechada: ${settings.emergencyReason}`
            : "A barbearia está temporariamente fechada por imprevisto.",
          409
        );
      }

      const barber = await tx.barber.findFirst({
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
      });
      if (!barber) {
        throw new BookingError("Nenhum barbeiro disponível no momento.", 500);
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

      const [existingAppointments, existingBlocks] = await Promise.all([
        tx.appointment.findMany({
          where: {
            status: { in: [...ACTIVE_OCCUPYING_STATUSES] },
            startAt: { lt: dayEnd },
            endAt: { gt: dayStart },
          },
          select: { startAt: true, endAt: true, status: true },
        }),
        tx.timeBlock.findMany({
          where: {
            startAt: { lt: dayEnd },
            endAt: { gt: dayStart },
          },
          select: { startAt: true, endAt: true },
        }),
      ]);

      // Validate that requested time is a genuinely valid 15-min slot (expediente, almoço, antecedência 30 min, conflito)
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

      let bookingCode = generateBookingCode();
      for (let attempt = 0; attempt < 5; attempt++) {
        const dup = await tx.appointment.findUnique({ where: { bookingCode } });
        if (!dup) break;
        bookingCode = generateBookingCode();
      }

      const clientSession = await getClientSession();
      const matchedClient = clientSession
        ? { id: clientSession.clientId }
        : await tx.client.findUnique({ where: { phone: clientPhone }, select: { id: true } });

      return tx.appointment.create({
        data: {
          bookingCode,
          barberId: barber.id,
          clientId: matchedClient?.id ?? null,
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
        },
      });
    });

    return NextResponse.json({ appointment: created }, { status: 201 });
  } catch (error) {
    if (error instanceof BookingError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("POST /api/appointments error:", error);
    return NextResponse.json({ error: "Erro ao confirmar agendamento." }, { status: 500 });
  }
}
