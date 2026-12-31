import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { normalizeBrPhone } from "@/domain/phone";
import { customerNoteSchema } from "@/lib/validators";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ phone: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const { phone } = await context.params;
    const normalizedPhone = normalizeBrPhone(decodeURIComponent(phone));
    if (!normalizedPhone) {
      return NextResponse.json(
        { error: "Telefone inválido para salvar ficha técnica." },
        { status: 400 }
      );
    }

    if (session.role !== "ADMIN") {
      const hasRelation = await prisma.appointment.findFirst({
        where: { barberId: session.barberId, clientPhone: normalizedPhone },
        select: { id: true },
      });
      if (!hasRelation) {
        return NextResponse.json(
          { error: "Sem permissão para editar a ficha de um cliente que você ainda não atendeu." },
          { status: 403 }
        );
      }
    }

    const body = await request.json();
    const parsed = customerNoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Observação inválida." },
        { status: 400 }
      );
    }

    if (parsed.data.notes === "") {
      await prisma.customerNote.deleteMany({
        where: { phone: normalizedPhone },
      });
      return NextResponse.json({ phone: normalizedPhone, notes: "" });
    }

    const saved = await prisma.customerNote.upsert({
      where: { phone: normalizedPhone },
      create: {
        phone: normalizedPhone,
        notes: parsed.data.notes,
      },
      update: {
        notes: parsed.data.notes,
      },
    });

    return NextResponse.json({ phone: saved.phone, notes: saved.notes });
  } catch (error) {
    console.error("PUT /api/admin/clients/[phone]/note error:", error);
    return NextResponse.json({ error: "Erro ao salvar ficha técnica." }, { status: 500 });
  }
}

export const PATCH = PUT;
