import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientSession } from "@/lib/client-auth";

export async function GET() {
  const session = await getClientSession();
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  const [client, rewards] = await Promise.all([
    prisma.client.findUnique({
      where: { id: session.clientId },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        loyaltyPoints: true,
        createdAt: true,
        loyaltyTransactions: {
          orderBy: { createdAt: "desc" },
          take: 20,
        },
      },
    }),
    prisma.loyaltyReward.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { pointsCost: "asc" }],
    }),
  ]);

  if (!client) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  return NextResponse.json({ authenticated: true, client, rewards });
}
