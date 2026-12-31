import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { barberUpdateSchema } from "@/lib/validators";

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

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json({ error: "Acesso restrito ao administrador." }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = barberUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados do barbeiro inválidos." },
        { status: 400 }
      );
    }

    const existing = await prisma.barber.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Barbeiro não encontrado." }, { status: 404 });
    }

    const {
      name,
      email,
      password,
      role,
      commissionPct,
      productCommissionPct,
      isActive,
      sortOrder,
    } = parsed.data;

    const isRemovingAdminPrivileges =
      existing.role === "ADMIN" &&
      existing.isActive &&
      (isActive === false || (role !== undefined && role !== "ADMIN"));

    if (isRemovingAdminPrivileges) {
      const activeAdminCount = await prisma.barber.count({
        where: { role: "ADMIN", isActive: true },
      });
      if (activeAdminCount <= 1) {
        return NextResponse.json(
          { error: "É necessário manter pelo menos um administrador ativo." },
          { status: 400 }
        );
      }
    }

    if (email !== undefined && email !== existing.email) {
      const duplicate = await prisma.barber.findUnique({
        where: { email },
        select: { id: true },
      });
      if (duplicate) {
        return NextResponse.json(
          { error: "Já existe um barbeiro cadastrado com este e-mail." },
          { status: 409 }
        );
      }
    }

    const passwordHash = password ? await bcrypt.hash(password, 12) : undefined;

    const updated = await prisma.barber.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(email !== undefined ? { email } : {}),
        ...(passwordHash !== undefined
          ? { passwordHash, tokenVersion: { increment: 1 } }
          : {}),
        ...(role !== undefined ? { role } : {}),
        ...(commissionPct !== undefined ? { commissionPct } : {}),
        ...(productCommissionPct !== undefined ? { productCommissionPct } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
        ...(sortOrder !== undefined ? { sortOrder } : {}),
      },
      select: barberPublicSelect,
    });

    return NextResponse.json({ barber: updated });
  } catch (error) {
    console.error("PATCH /api/admin/barbers/[id] error:", error);
    return NextResponse.json({ error: "Erro ao atualizar barbeiro." }, { status: 500 });
  }
}
