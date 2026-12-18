import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import {
  getShopDayBounds,
  getShopWeekBounds,
  toShopDateString,
} from "@/lib/timezone";
import { dateRegex } from "@/lib/validators";

export async function GET(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const { searchParams } = request.nextUrl;
    const view = searchParams.get("view") === "week" ? "week" : "day";
    const rawDate = searchParams.get("date");
    const dateStr = rawDate && dateRegex.test(rawDate) ? rawDate : toShopDateString(new Date());

    const bounds =
      view === "week"
        ? getShopWeekBounds(dateStr)
        : { ...getShopDayBounds(dateStr), startDateStr: dateStr, endDateStr: dateStr };

    const [appointments, timeBlocks, settings, services] = await Promise.all([
      prisma.appointment.findMany({
        where: {
          startAt: { lt: bounds.end },
          endAt: { gt: bounds.start },
        },
        include: { services: true },
        orderBy: { startAt: "asc" },
      }),
      prisma.timeBlock.findMany({
        where: {
          startAt: { lt: bounds.end },
          endAt: { gt: bounds.start },
        },
        orderBy: { startAt: "asc" },
      }),
      prisma.shopSettings.findUnique({ where: { id: "default" } }),
      prisma.service.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
    ]);

    return NextResponse.json({
      view,
      date: dateStr,
      startDate: bounds.startDateStr,
      endDate: bounds.endDateStr,
      isEmergencyClosed: settings?.isEmergencyClosed ?? false,
      emergencyReason: settings?.emergencyReason ?? null,
      appointments,
      timeBlocks,
      services,
    });
  } catch (error) {
    console.error("GET /api/admin/agenda error:", error);
    return NextResponse.json({ error: "Erro ao carregar agenda." }, { status: 500 });
  }
}
