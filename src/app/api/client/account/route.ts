import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientSession, CLIENT_COOKIE_NAME } from "@/lib/client-auth";

export async function DELETE() {
  const session = await getClientSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    await prisma.client.delete({ where: { id: session.clientId } });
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
