import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const rewards = await prisma.loyaltyReward.findMany({
      orderBy: [{ sortOrder: "asc" }, { pointsCost: "asc" }],
    });

    return NextResponse.json({ rewards });
  } catch (error) {
    console.error("GET /api/admin/rewards error:", error);
    return NextResponse.json({ error: "Erro ao carregar recompensas." }, { status: 500 });
  }
}
