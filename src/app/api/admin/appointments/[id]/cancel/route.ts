import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { barberCancelSchema } from "@/lib/validators";
import {
  buildBarberCancelWhatsAppMessage,
  buildWhatsAppUrl,
  formatShopDateBR,
  formatShopTimeBR,
} from "@/lib/format";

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
    const parsed = barberCancelSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados de cancelamento inválidos." },
        { status: 400 }
      );
    }

    const existing = await prisma.appointment.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Agendamento não encontrado." }, { status: 404 });
    }

    if (session.role !== "ADMIN" && existing.barberId !== session.barberId) {
      return NextResponse.json(
        { error: "Sem permissão para alterar atendimentos de outro barbeiro." },
        { status: 403 }
      );
    }

    if (existing.status === "COMPLETED") {
      return NextResponse.json(
        { error: "Não é possível cancelar um atendimento já concluído." },
        { status: 409 }
      );
    }

    const { reason, notes, keepTimeBlocked } = parsed.data;

    const updated = await prisma.$transaction(async (tx) => {
      const appt = await tx.appointment.update({
        where: { id },
        data: {
          status: "CANCELLED_BARBER",
          cancelReason: reason,
          cancelNotes: notes?.trim() || null,
        },
        include: { services: true },
      });

      if (keepTimeBlocked) {
        await tx.timeBlock.create({
          data: {
            barberId: existing.barberId,
            startAt: existing.startAt,
            endAt: existing.endAt,
            reason: `Bloqueado após cancelamento: ${reason}`,
          },
        });
      }

      return appt;
    });

    const message = buildBarberCancelWhatsAppMessage({
      clientName: updated.clientName,
      dateStr: formatShopDateBR(updated.startAt),
      timeStr: formatShopTimeBR(updated.startAt),
      reason,
      notes,
    });

    const whatsappUrl = buildWhatsAppUrl(updated.clientPhone, message);

    return NextResponse.json({
      appointment: updated,
      whatsappUrl,
      whatsappMessage: message,
    });
  } catch (error) {
    console.error("POST /api/admin/appointments/[id]/cancel error:", error);
    return NextResponse.json({ error: "Erro ao cancelar agendamento." }, { status: 500 });
  }
}
