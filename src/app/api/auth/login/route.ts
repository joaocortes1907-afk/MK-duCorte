import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validators";
import { signSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const DUMMY_BCRYPT_HASH = "$2b$12$C6UzMDM.H6dfI/f/IKcEeO1J7x3vH6H7vN7m0F6mQ9E9k5o0X9S2W";

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`admin-login:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Muitas tentativas de login. Tente novamente em alguns minutos." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
      );
    }

    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Credenciais inválidas." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const barber = await prisma.barber.findUnique({ where: { email } });

    if (!barber || !barber.isActive) {
      await bcrypt.compare(parsed.data.password, DUMMY_BCRYPT_HASH);
      return NextResponse.json({ error: "E-mail ou senha incorretos." }, { status: 401 });
    }

    const validPassword = await bcrypt.compare(parsed.data.password, barber.passwordHash);
    if (!validPassword) {
      return NextResponse.json({ error: "E-mail ou senha incorretos." }, { status: 401 });
    }

    const token = await signSessionToken({
      barberId: barber.id,
      email: barber.email,
      name: barber.name,
      role: barber.role,
      tokenVersion: barber.tokenVersion,
    });

    const response = NextResponse.json({
      barber: {
        id: barber.id,
        name: barber.name,
        email: barber.email,
        role: barber.role,
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json({ error: "Erro ao autenticar." }, { status: 500 });
  }
}
