import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { updateSettingsSchema } from "@/lib/validators";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const [settings, businessHours] = await Promise.all([
    prisma.shopSettings.findUnique({ where: { id: "default" } }),
    prisma.businessHours.findMany({ orderBy: { dayOfWeek: "asc" } }),
  ]);

  return NextResponse.json({ settings, businessHours });
}

export async function PUT(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json({ error: "Acesso restrito ao administrador." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = updateSettingsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Configurações inválidas." },
        { status: 400 }
      );
    }

    const { minCancelNoticeMin, isEmergencyClosed, emergencyReason, businessHours } = parsed.data;

    await prisma.$transaction(async (tx) => {
      if (
        minCancelNoticeMin !== undefined ||
        isEmergencyClosed !== undefined ||
        emergencyReason !== undefined
      ) {
        await tx.shopSettings.update({
          where: { id: "default" },
          data: {
            ...(minCancelNoticeMin !== undefined ? { minCancelNoticeMin } : {}),
            ...(isEmergencyClosed !== undefined ? { isEmergencyClosed } : {}),
            ...(emergencyReason !== undefined
              ? { emergencyReason: emergencyReason?.trim() || null }
              : {}),
          },
        });
      }

      if (businessHours) {
        for (const day of businessHours) {
          await tx.businessHours.upsert({
            where: { dayOfWeek: day.dayOfWeek },
            update: {
              isOpen: day.isOpen,
              openTime: day.openTime,
              lunchStart: day.lunchStart || null,
              lunchEnd: day.lunchEnd || null,
              closeTime: day.closeTime,
            },
            create: {
              dayOfWeek: day.dayOfWeek,
              isOpen: day.isOpen,
              openTime: day.openTime,
              lunchStart: day.lunchStart || null,
              lunchEnd: day.lunchEnd || null,
              closeTime: day.closeTime,
            },
          });
        }
      }
    });

    const [settings, updatedHours] = await Promise.all([
      prisma.shopSettings.findUnique({ where: { id: "default" } }),
      prisma.businessHours.findMany({ orderBy: { dayOfWeek: "asc" } }),
    ]);

    return NextResponse.json({ settings, businessHours: updatedHours });
  } catch (error) {
    console.error("PUT /api/admin/settings error:", error);
    return NextResponse.json({ error: "Erro ao salvar configurações." }, { status: 500 });
  }
}

export const PATCH = PUT;
