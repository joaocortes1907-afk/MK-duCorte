import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientSession, CLIENT_COOKIE_NAME } from "@/lib/client-auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function DELETE(request: NextRequest) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`client-account:${ip}`, 5, 15 * 60 * 1000);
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
    const deleted = await prisma.$transaction(async (tx) => {
      const client = await tx.client.findUnique({
        where: { id: session.clientId },
        select: { id: true, phone: true },
      });

      if (!client) {
        return false;
      }

      const appointments = await tx.appointment.findMany({
        where: { clientId: client.id },
        select: { id: true },
      });

      for (const appt of appointments) {
        await tx.appointment.update({
          where: { id: appt.id },
          data: {
            clientId: null,
            clientName: "Cliente removido",
            clientPhone: `ANON-${appt.id.slice(-8)}`,
          },
        });
      }

      await tx.barberReview.updateMany({
        where: { clientId: client.id },
        data: {
          clientId: null,
          clientName: "Cliente anônimo",
        },
      });

      if (appointments.length > 0) {
        await tx.customerNote.deleteMany({
          where: { phone: client.phone },
        });
      }

      await tx.client.delete({
        where: { id: client.id },
      });

      return true;
    });

    if (!deleted) {
      return NextResponse.json({ error: "Conta não encontrada." }, { status: 404 });
    }

    const response = NextResponse.json({ ok: true });
    response.cookies.set(CLIENT_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
    return response;
  } catch (error) {
    console.error("DELETE /api/client/account error:", error);
    return NextResponse.json({ error: "Erro ao excluir conta." }, { status: 500 });
  }
}
