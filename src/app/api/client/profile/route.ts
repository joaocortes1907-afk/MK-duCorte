import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { brPhoneSchema } from "@/lib/validators";
import { getClientSession, signClientToken, CLIENT_COOKIE_NAME } from "@/lib/client-auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome completo.").max(80),
  phone: brPhoneSchema,
  email: z.string().trim().email("Informe um e-mail válido."),
});

export async function PATCH(request: NextRequest) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`client-profile:${ip}`, 15, 15 * 60 * 1000);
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
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const phone = parsed.data.phone;

    const conflict = await prisma.client.findFirst({
      where: {
        id: { not: session.clientId },
        OR: [{ email }, { phone }],
      },
    });

    if (conflict) {
      return NextResponse.json(
        { error: "E-mail ou celular já está em uso por outra conta." },
        { status: 409 }
      );
    }

    const updated = await prisma.client.update({
      where: { id: session.clientId },
      data: {
        name: parsed.data.name,
        phone,
        email,
      },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        loyaltyPoints: true,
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

    const response = NextResponse.json({
      client: {
        id: updated.id,
        name: updated.name,
        phone: updated.phone,
        email: updated.email,
        loyaltyPoints: updated.loyaltyPoints,
      },
    });
    response.cookies.set(CLIENT_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch (error) {
    console.error("PATCH /api/client/profile error:", error);
    return NextResponse.json({ error: "Erro ao atualizar perfil." }, { status: 500 });
  }
}
