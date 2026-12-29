import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { barberCreateSchema } from "@/lib/validators";

const barberPublicSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  commissionPct: true,
  productCommissionPct: true,
  sortOrder: true,
  isActive: true,
  createdAt: true,
  _count: { select: { appointments: true } },
} as const;

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json({ error: "Acesso restrito ao administrador." }, { status: 403 });
  }

  try {
    const [barbers, reviewStats] = await Promise.all([
      prisma.barber.findMany({
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: barberPublicSelect,
      }),
      prisma.barberReview.groupBy({
        by: ["barberId"],
        _avg: { rating: true },
        _count: { _all: true },
      }),
    ]);

    const reviewByBarber = new Map<string, { avgRating: number | null; reviewCount: number }>();
    for (const stat of reviewStats) {
      reviewByBarber.set(stat.barberId, {
        avgRating:
          stat._avg.rating !== null ? Math.round(stat._avg.rating * 10) / 10 : null,
        reviewCount: stat._count._all,
      });
    }

    const enriched = barbers.map((b) => {
      const stats = reviewByBarber.get(b.id);
      return {
        ...b,
        avgRating: stats?.avgRating ?? null,
        reviewCount: stats?.reviewCount ?? 0,
      };
    });

    return NextResponse.json({ barbers: enriched });
  } catch (error) {
    console.error("GET /api/admin/barbers error:", error);
    return NextResponse.json({ error: "Erro ao listar barbeiros." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json({ error: "Acesso restrito ao administrador." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = barberCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados do barbeiro inválidos." },
        { status: 400 }
      );
    }

    const { name, email, password, role, commissionPct, productCommissionPct, isActive } =
      parsed.data;

    const existing = await prisma.barber.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Já existe um barbeiro cadastrado com este e-mail." },
        { status: 409 }
      );
    }

    const [passwordHash, maxSort] = await Promise.all([
      bcrypt.hash(password, 10),
      prisma.barber.aggregate({ _max: { sortOrder: true } }),
    ]);

    const created = await prisma.barber.create({
      data: {
        name,
        email,
        passwordHash,
        role,
        commissionPct,
        productCommissionPct,
        isActive,
        sortOrder: (maxSort._max.sortOrder ?? -1) + 1,
      },
      select: barberPublicSelect,
    });

    return NextResponse.json({ barber: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/barbers error:", error);
    return NextResponse.json({ error: "Erro ao cadastrar barbeiro." }, { status: 500 });
  }
}
