import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientSession, signClientToken, CLIENT_COOKIE_NAME } from "@/lib/client-auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(6, "Informe sua senha atual."),
  newPassword: z.string().min(8, "A nova senha deve ter pelo menos 8 caracteres.").max(100),
});

export async function PATCH(request: NextRequest) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`client-password:${ip}`, 10, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Muitas tentativas. Tente novamente em alguns minutos." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
    );
  }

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

    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    const updated = await prisma.client.update({
      where: { id: client.id },
      data: {
        passwordHash,
        tokenVersion: { increment: 1 },
      },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        tokenVersion: true,
      },
    });

    const token = await signClientToken({
      clientId: updated.id,
      email: updated.email,
      name: updated.name,
      phone: updated.phone,
      tokenVersion: updated.tokenVersion,
    });

    const response = NextResponse.json({ ok: true });
    response.cookies.set(CLIENT_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return response;
  } catch (error) {
    console.error("PATCH /api/client/password error:", error);
    return NextResponse.json({ error: "Erro ao alterar senha." }, { status: 500 });
  }
}
