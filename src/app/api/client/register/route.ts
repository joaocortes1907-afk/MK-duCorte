import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { brPhoneSchema } from "@/lib/validators";
import { signClientToken, CLIENT_COOKIE_NAME } from "@/lib/client-auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome completo.").max(80),
  phone: brPhoneSchema,
  email: z.string().trim().email("Informe um e-mail válido."),
  password: z.string().min(6, "A senha deve ter pelo menos 6 caracteres.").max(100),
});

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`client-register:${ip}`, 5, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Muitas tentativas de cadastro. Tente novamente em alguns minutos." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
      );
    }

    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const phone = parsed.data.phone;

    const existing = await prisma.client.findFirst({
      where: { OR: [{ email }, { phone }] },
    });

    if (existing) {
      return NextResponse.json(
        {
          error:
            existing.email === email
              ? "Este e-mail já está cadastrado."
              : "Este número de celular já está cadastrado.",
        },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);

    const client = await prisma.$transaction(async (tx) => {
      const created = await tx.client.create({
        data: {
          name: parsed.data.name,
          phone,
          email,
          passwordHash,
          loyaltyPoints: 0,
        },
      });

      // Link any previous appointments with the same phone
      await tx.appointment.updateMany({
        where: { clientPhone: phone, clientId: null },
        data: { clientId: created.id },
      });

      return created;
    });

    const token = await signClientToken({
      clientId: client.id,
      email: client.email,
      name: client.name,
      phone: client.phone,
    });

    const response = NextResponse.json(
      {
        client: {
          id: client.id,
          name: client.name,
          phone: client.phone,
          email: client.email,
          loyaltyPoints: client.loyaltyPoints,
        },
      },
      { status: 201 }
    );

    response.cookies.set(CLIENT_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return response;
  } catch (error) {
    console.error("POST /api/client/register error:", error);
    return NextResponse.json({ error: "Erro ao criar conta." }, { status: 500 });
  }
}
