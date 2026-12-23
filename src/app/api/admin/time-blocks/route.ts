import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { createTimeBlockSchema } from "@/lib/validators";
import { parseShopDateTime } from "@/lib/timezone";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const timeBlocks = await prisma.timeBlock.findMany({
    where: session.role === "ADMIN" ? undefined : { barberId: session.barberId },
    include: { barber: { select: { id: true, name: true } } },
    orderBy: { startAt: "desc" },
    take: 50,
  });

  return NextResponse.json({
    timeBlocks: timeBlocks.map((tb) => ({
      ...tb,
      barberName: tb.barber?.name ?? null,
    })),
  });
}

export async function POST(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = createTimeBlockSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const startAt = parseShopDateTime(parsed.data.date, parsed.data.startTime);
    const endAt = parseShopDateTime(parsed.data.date, parsed.data.endTime);

    if (endAt.getTime() <= startAt.getTime()) {
      return NextResponse.json(
        { error: "O horário final deve ser posterior ao horário inicial." },
        { status: 400 }
      );
    }

    let targetBarberId = session.barberId;
    if (session.role === "ADMIN" && parsed.data.barberId && parsed.data.barberId.trim()) {
      const targetBarber = await prisma.barber.findFirst({
        where: { id: parsed.data.barberId.trim(), isActive: true },
        select: { id: true },
      });
      if (!targetBarber) {
        return NextResponse.json(
          { error: "Barbeiro selecionado não encontrado ou inativo." },
          { status: 404 }
        );
      }
      targetBarberId = targetBarber.id;
    }

    const created = await prisma.timeBlock.create({
      data: {
        barberId: targetBarberId,
        startAt,
        endAt,
        reason: parsed.data.reason,
      },
      include: { barber: { select: { id: true, name: true } } },
    });

    return NextResponse.json(
      { timeBlock: { ...created, barberName: created.barber?.name ?? null } },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/admin/time-blocks error:", error);
    return NextResponse.json({ error: "Erro ao criar bloqueio de horário." }, { status: 500 });
  }
}
