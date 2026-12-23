import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { loyaltyRewardUpdateSchema } from "@/lib/validators";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json({ error: "Acesso restrito ao administrador." }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = loyaltyRewardUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados da recompensa inválidos." },
        { status: 400 }
      );
    }

    const existing = await prisma.loyaltyReward.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Recompensa não encontrada." }, { status: 404 });
    }

    const updated = await prisma.loyaltyReward.update({
      where: { id },
      data: parsed.data,
    });

    return NextResponse.json({ reward: updated });
  } catch (error) {
    console.error("PATCH /api/admin/rewards/[id] error:", error);
    return NextResponse.json({ error: "Erro ao atualizar recompensa." }, { status: 500 });
  }
}
