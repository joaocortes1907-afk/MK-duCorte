import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientSession } from "@/lib/client-auth";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(6, "Informe sua senha atual."),
  newPassword: z.string().min(6, "A nova senha deve ter pelo menos 6 caracteres.").max(100),
});

export async function PATCH(request: NextRequest) {
  const session = await getClientSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const client = await prisma.client.findUnique({ where: { id: session.clientId } });
    if (!client) {
      return NextResponse.json({ error: "Conta não encontrada." }, { status: 404 });
    }

    const valid = await bcrypt.compare(parsed.data.currentPassword, client.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Senha atual incorreta." }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
    await prisma.client.update({
      where: { id: client.id },
      data: { passwordHash },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/client/password error:", error);
    return NextResponse.json({ error: "Erro ao alterar senha." }, { status: 500 });
  }
}
