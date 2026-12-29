import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientSession } from "@/lib/client-auth";
import { barberReviewCreateSchema } from "@/lib/validators";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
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

    if (!appointment) {
      return NextResponse.json({ error: "Agendamento não encontrado." }, { status: 404 });
    }

    const clientSession = await getClientSession();
    const matchesSession =
      Boolean(clientSession) &&
      (appointment.clientId === clientSession!.clientId ||
        appointment.clientPhone === clientSession!.phone);
    const matchesPhone =
      Boolean(parsed.data.phone) && parsed.data.phone === appointment.clientPhone;

    if (!matchesSession && !matchesPhone) {
      return NextResponse.json(
        { error: "Você não tem permissão para avaliar este atendimento." },
        { status: 403 }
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
    console.error("POST /api/appointments/[code]/review error:", error);
    return NextResponse.json({ error: "Erro ao enviar avaliação." }, { status: 500 });
  }
}
