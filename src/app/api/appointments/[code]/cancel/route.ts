import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientSession } from "@/lib/client-auth";
import { clientCancelSchema } from "@/lib/validators";
import { canClientCancelAppointment } from "@/domain/cancellation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const limit = checkRateLimit(`appt-cancel:${getClientIp(request)}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Muitas tentativas de cancelamento. Tente novamente em alguns minutos." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
      );
    }

    const { code } = await context.params;
    const body = await request.json();
    const parsed = clientCancelSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Telefone inválido." },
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
    const matchesPhone = Boolean(appointment) && appointment!.clientPhone === parsed.data.phone;

    if (!appointment || (!matchesSession && !matchesPhone)) {
      return NextResponse.json(
        { error: "Agendamento não encontrado ou telefone não confere." },
        { status: 404 }
      );
    }

    const settings = await prisma.shopSettings.findUnique({ where: { id: "default" } });
    const minCancelNoticeMin = settings?.minCancelNoticeMin ?? 120;

    const check = canClientCancelAppointment(
      appointment.startAt,
      appointment.status,
      minCancelNoticeMin,
      new Date()
    );

    if (!check.allowed) {
      return NextResponse.json(
        { error: check.reason ?? "Cancelamento online indisponível para este horário." },
        { status: 409 }
      );
    }

    const updated = await prisma.appointment.update({
      where: { id: appointment.id },
      data: {
        status: "CANCELLED_CLIENT",
        cancelReason: "Cancelado pelo cliente via site",
      },
      include: { services: true },
    });

    return NextResponse.json({ appointment: updated });
  } catch (error) {
    console.error("POST /api/appointments/[code]/cancel error:", error);
    return NextResponse.json({ error: "Erro ao cancelar agendamento." }, { status: 500 });
  }
}
