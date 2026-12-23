import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { expenseUpsertSchema } from "@/lib/validators";
import { parseShopDateTime } from "@/lib/timezone";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json({ error: "Acesso restrito ao administrador." }, { status: 403 });
  }

  const expenses = await prisma.expense.findMany({
    orderBy: { date: "desc" },
    take: 100,
  });

  return NextResponse.json({ expenses });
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
    const parsed = expenseUpsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados da despesa inválidos." },
        { status: 400 }
      );
    }

    const created = await prisma.expense.create({
      data: {
        description: parsed.data.description,
        category: parsed.data.category,
        amountCents: parsed.data.amountCents,
        date: parseShopDateTime(parsed.data.date, "12:00"),
      },
    });

    return NextResponse.json({ expense: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/expenses error:", error);
    return NextResponse.json({ error: "Erro ao registrar despesa." }, { status: 500 });
  }
}
