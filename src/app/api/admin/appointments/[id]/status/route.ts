import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";

const statusPatchSchema = z.object({
  status: z.enum(["CONFIRMED", "IN_CHAIR", "NO_SHOW"]),
});

export async function PATCH(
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
    const parsed = statusPatchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Status inválido." }, { status: 400 });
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

    if (
      existing.status === "COMPLETED" ||
      existing.status === "CANCELLED_CLIENT" ||
      existing.status === "CANCELLED_BARBER"
    ) {
      return NextResponse.json(
        { error: "Não é possível alterar o status de um agendamento finalizado ou cancelado." },
        { status: 409 }
      );
    }

    const updated = await prisma.appointment.update({
      where: { id },
      data: { status: parsed.data.status },
      include: { services: true },
    });

    return NextResponse.json({ appointment: updated });
  } catch (error) {
    console.error("PATCH /api/admin/appointments/[id]/status error:", error);
    return NextResponse.json({ error: "Erro ao atualizar status." }, { status: 500 });
  }
}
