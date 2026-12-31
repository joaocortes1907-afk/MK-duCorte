import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getClientSession } from "@/lib/client-auth";
import { barberReviewCreateSchema } from "@/lib/validators";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const limit = checkRateLimit(`appt-review:${getClientIp(request)}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Muitas tentativas de avaliação. Tente novamente em alguns minutos." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
      );
    }

    const { code } = await context.params;
    const body = await request.json();
    const parsed = barberReviewCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados da avaliação inválidos." },
        { status: 400 }
      );
    }

    const bookingCode = code.trim().toUpperCase();
    const appointment = await prisma.appointment.findUnique({
      where: { bookingCode },
      include: {
        review: true,
        barber: { select: { id: true, name: true } },
      },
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

    if (appointment.status !== "COMPLETED") {
      return NextResponse.json(
        { error: "Você só pode avaliar após a conclusão do atendimento." },
        { status: 409 }
      );
    }

    if (appointment.review) {
      return NextResponse.json(
        { error: "Este atendimento já foi avaliado." },
        { status: 409 }
      );
    }

    const review = await prisma.barberReview.create({
      data: {
        appointmentId: appointment.id,
        barberId: appointment.barberId,
        clientId: appointment.clientId ?? clientSession?.clientId ?? null,
        clientName: appointment.clientName,
        rating: parsed.data.rating,
        comment: parsed.data.comment || null,
      },
    });

    return NextResponse.json({ review }, { status: 201 });
  } catch (error) {
    if (
      (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") ||
      (typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: unknown }).code === "P2002")
    ) {
      return NextResponse.json(
        { error: "Este atendimento já foi avaliado." },
        { status: 409 }
      );
    }
    console.error("POST /api/appointments/[code]/review error:", error);
    return NextResponse.json({ error: "Erro ao enviar avaliação." }, { status: 500 });
  }
}
