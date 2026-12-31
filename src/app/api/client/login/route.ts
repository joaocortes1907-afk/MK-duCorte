import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { normalizeBrPhone } from "@/domain/phone";
import { signClientToken, CLIENT_COOKIE_NAME } from "@/lib/client-auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const DUMMY_BCRYPT_HASH = "$2b$12$C6UzMDM.H6dfI/f/IKcEeO1J7x3vH6H7vN7m0F6mQ9E9k5o0X9S2W";

const clientLoginSchema = z.object({
  identifier: z.string().trim().min(3, "Informe seu e-mail ou celular."),
  password: z.string().min(6, "Senha inválida."),
});

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`client-login:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Muitas tentativas de login. Tente novamente em alguns minutos." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
      );
    }

    const body = await request.json();
    const parsed = clientLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Credenciais inválidas." },
        { status: 400 }
      );
    }

    const { identifier, password } = parsed.data;
    const normalizedPhone = normalizeBrPhone(identifier);

    const client = await prisma.client.findFirst({
      where: normalizedPhone
        ? { phone: normalizedPhone }
        : { email: identifier.toLowerCase() },
    });

    if (!client) {
      await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
      return NextResponse.json({ error: "E-mail/celular ou senha incorretos." }, { status: 401 });
    }

    const valid = await bcrypt.compare(password, client.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "E-mail/celular ou senha incorretos." }, { status: 401 });
    }

    const token = await signClientToken({
      clientId: client.id,
      email: client.email,
      name: client.name,
      phone: client.phone,
      tokenVersion: client.tokenVersion,
    });

    const response = NextResponse.json({
      client: {
        id: client.id,
        name: client.name,
        phone: client.phone,
        email: client.email,
        loyaltyPoints: client.loyaltyPoints,
      },
    });

    response.cookies.set(CLIENT_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error("POST /api/client/login error:", error);
    return NextResponse.json({ error: "Erro ao entrar na conta." }, { status: 500 });
  }
}
