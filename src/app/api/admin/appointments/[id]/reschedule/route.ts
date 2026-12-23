import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { adminRescheduleSchema } from "@/lib/validators";
import { hasScheduleConflict } from "@/domain/slots";
import { ACTIVE_OCCUPYING_STATUSES } from "@/domain/types";
import { parseShopDateTime } from "@/lib/timezone";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = adminRescheduleSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados de reagendamento inválidos." },
        { status: 400 }
      );
    }

    const appointment = await prisma.appointment.findUnique({
      where: { id },
      include: { services: true },
    });

    if (!appointment) {
      return NextResponse.json({ error: "Agendamento não encontrado." }, { status: 404 });
    }

    if (session.role !== "ADMIN" && appointment.barberId !== session.barberId) {
      return NextResponse.json(
        { error: "Sem permissão para alterar atendimentos de outro barbeiro." },
        { status: 403 }
      );
    }

    if (appointment.status !== "CONFIRMED" && appointment.status !== "IN_CHAIR") {
      return NextResponse.json(
        { error: "Apenas agendamentos confirmados ou na cadeira podem ser reagendados." },
        { status: 409 }
      );
    }

    const { date, time, allowOverlap } = parsed.data;
    const startAt = parseShopDateTime(date, time);
    const endAt = new Date(startAt.getTime() + appointment.totalDurationMin * 60 * 1000);

    const [otherAppointments, timeBlocks] = await Promise.all([
      prisma.appointment.findMany({
        where: {
          id: { not: appointment.id },
          barberId: appointment.barberId,
          status: { in: [...ACTIVE_OCCUPYING_STATUSES] },
          startAt: { lt: endAt },
          endAt: { gt: startAt },
        },
        select: { startAt: true, endAt: true, status: true },
      }),
      prisma.timeBlock.findMany({
        where: {
          barberId: appointment.barberId,
          startAt: { lt: endAt },
          endAt: { gt: startAt },
        },
        select: { startAt: true, endAt: true },
      }),
    ]);

    const conflict = hasScheduleConflict({ startAt, endAt }, otherAppointments, timeBlocks);
    if (conflict && !allowOverlap) {
      return NextResponse.json(
        {
          error:
            "Este horário sobrepõe outro agendamento ou bloqueio. Confirme se deseja forçar o reagendamento.",
          hasConflict: true,
        },
        { status: 409 }
      );
    }

    const updated = await prisma.appointment.update({
      where: { id: appointment.id },
      data: { startAt, endAt },
      include: { services: true },
    });

    return NextResponse.json({ appointment: updated });
  } catch (error) {
    console.error("POST /api/admin/appointments/[id]/reschedule error:", error);
    return NextResponse.json({ error: "Erro ao reagendar atendimento." }, { status: 500 });
  }
}

export const PATCH = POST;
