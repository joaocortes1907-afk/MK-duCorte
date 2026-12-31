import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getClientSession } from "@/lib/client-auth";
import { clientRescheduleSchema } from "@/lib/validators";
import { canClientCancelAppointment } from "@/domain/cancellation";
import { generateAvailableSlots } from "@/domain/slots";
import { ACTIVE_OCCUPYING_STATUSES } from "@/domain/types";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  addDaysToDateString,
  getDayOfWeek,
  getShopDayBounds,
  toShopDateString,
} from "@/lib/timezone";

class SlotUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SlotUnavailableError";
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

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const limit = checkRateLimit(`appt-reschedule:${getClientIp(request)}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Muitas tentativas de reagendamento. Tente novamente em alguns minutos." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
      );
    }

    const { code } = await context.params;
    const body = await request.json();
    const parsed = clientRescheduleSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados de reagendamento inválidos." },
        { status: 400 }
      );
    }

    const bookingCode = code.trim().toUpperCase();
    const appointment = await prisma.appointment.findUnique({
      where: { bookingCode },
      include: { services: true },
    });

    const clientSession = await getClientSession();
    const matchesSession =
      Boolean(clientSession) && appointment?.clientId === clientSession!.clientId;
    const matchesPhone =
      Boolean(appointment) &&
      Boolean(parsed.data.phone) &&
      parsed.data.phone === appointment!.clientPhone;

    if (!appointment || (!matchesSession && !matchesPhone)) {
      return NextResponse.json(
        { error: "Agendamento não encontrado ou telefone não confere." },
        { status: 404 }
      );
    }

    if (appointment.status !== "CONFIRMED") {
      return NextResponse.json(
        { error: "Apenas agendamentos confirmados podem ser reagendados online." },
        { status: 409 }
      );
    }

    const now = new Date();
    const settings = await prisma.shopSettings.findUnique({ where: { id: "default" } });

    if (settings?.isEmergencyClosed) {
      return NextResponse.json(
        {
          error:
            settings.emergencyReason ||
            "A barbearia está fechada temporariamente no momento.",
        },
        { status: 409 }
      );
    }

    const minCancelNoticeMin = settings?.minCancelNoticeMin ?? 120;
    const noticeCheck = canClientCancelAppointment(
      appointment.startAt,
      appointment.status,
      minCancelNoticeMin,
      now
    );

    if (!noticeCheck.allowed) {
      const reason = noticeCheck.reason
        ? noticeCheck.reason
            .replace("cancelamento", "reagendamento")
            .replace("cancelados", "reagendados")
        : "Reagendamento online indisponível para este horário.";
      return NextResponse.json({ error: reason }, { status: 409 });
    }

    const { date, time } = parsed.data;
    const todayStr = toShopDateString(now);
    const maxDateStr = addDaysToDateString(todayStr, 30);

    if (date < todayStr || date > maxDateStr) {
      return NextResponse.json(
        { error: "Este horário não está mais disponível. Escolha outro horário." },
        { status: 409 }
      );
    }

    const dayOfWeek = getDayOfWeek(date);
    const { start: dayStart, end: dayEnd } = getShopDayBounds(date);

    const updated = await runSerializableTransaction(async (tx) => {
      const [schedule, otherAppointments, timeBlocks] = await Promise.all([
        tx.businessHours.findUnique({ where: { dayOfWeek } }),
        tx.appointment.findMany({
          where: {
            id: { not: appointment.id },
            barberId: appointment.barberId,
            status: { in: [...ACTIVE_OCCUPYING_STATUSES] },
            startAt: { lt: dayEnd },
            endAt: { gt: dayStart },
          },
          select: { startAt: true, endAt: true, status: true },
        }),
        tx.timeBlock.findMany({
          where: {
            barberId: appointment.barberId,
            startAt: { lt: dayEnd },
            endAt: { gt: dayStart },
          },
          select: { startAt: true, endAt: true },
        }),
      ]);

      const slots = generateAvailableSlots({
        dateStr: date,
        durationMin: appointment.totalDurationMin,
        schedule,
        appointments: otherAppointments,
        timeBlocks,
        now,
        isEmergencyClosed: false,
      });

      const matchedSlot = slots.find((slot) => slot.time === time);
      if (!matchedSlot) {
        throw new SlotUnavailableError(
          "Este horário não está mais disponível. Escolha outro horário."
        );
      }

      const appt = await tx.appointment.update({
        where: { id: appointment.id },
        data: {
          startAt: new Date(matchedSlot.startAt),
          endAt: new Date(matchedSlot.endAt),
        },
        include: {
          services: true,
          barber: { select: { id: true, name: true } },
        },
      });

      return {
        ...appt,
        barberId: appt.barberId,
        barberName: appt.barber?.name ?? null,
      };
    });

    return NextResponse.json({ appointment: updated });
  } catch (error) {
    if (error instanceof SlotUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (isSerializationConflict(error)) {
      return NextResponse.json(
        { error: "Este horário acabou de ser ocupado. Por favor, tente novamente." },
        { status: 409 }
      );
    }
    console.error("POST /api/appointments/[code]/reschedule error:", error);
    return NextResponse.json({ error: "Erro ao reagendar atendimento." }, { status: 500 });
  }
}
