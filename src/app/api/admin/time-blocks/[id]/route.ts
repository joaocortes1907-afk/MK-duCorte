import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const existing = await prisma.timeBlock.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Bloqueio não encontrado." }, { status: 404 });
    }

    if (session.role !== "ADMIN" && existing.barberId !== session.barberId) {
      return NextResponse.json(
        { error: "Sem permissão para alterar atendimentos de outro barbeiro." },
        { status: 403 }
      );
    }

    await prisma.timeBlock.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/admin/time-blocks/[id] error:", error);
    return NextResponse.json({ error: "Erro ao remover bloqueio." }, { status: 500 });
  }
}
