import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateAvailableSlots } from "@/domain/slots";
import { ACTIVE_OCCUPYING_STATUSES } from "@/domain/types";
import {
  getDayOfWeek,
  getShopDayBounds,
  toShopDateString,
  addDaysToDateString,
} from "@/lib/timezone";
import { dateRegex } from "@/lib/validators";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const date = searchParams.get("date");
    const durationParam = searchParams.get("durationMin");

    if (!date || !dateRegex.test(date)) {
      return NextResponse.json({ error: "Parâmetro 'date' inválido (use YYYY-MM-DD)." }, { status: 400 });
    }

    const durationMin = Number.parseInt(durationParam ?? "", 10);
    if (Number.isNaN(durationMin) || durationMin < 15 || durationMin > 480) {
      return NextResponse.json({ error: "Parâmetro 'durationMin' inválido." }, { status: 400 });
    }

    const now = new Date();
    const todayStr = toShopDateString(now);
    const maxDateStr = addDaysToDateString(todayStr, 30);

    if (date < todayStr || date > maxDateStr) {
      return NextResponse.json({
        date,
        durationMin,
        isEmergencyClosed: false,
        emergencyReason: null,
        slots: [],
      });
    }

    const settings = await prisma.shopSettings.findUnique({ where: { id: "default" } });
    if (settings?.isEmergencyClosed) {
      return NextResponse.json({
        date,
        durationMin,
        isEmergencyClosed: true,
        emergencyReason: settings.emergencyReason,
        slots: [],
      });
    }

    const dayOfWeek = getDayOfWeek(date);
    const { start, end } = getShopDayBounds(date);

    const [schedule, appointments, timeBlocks] = await Promise.all([
      prisma.businessHours.findUnique({ where: { dayOfWeek } }),
      prisma.appointment.findMany({
        where: {
          status: { in: [...ACTIVE_OCCUPYING_STATUSES] },
          startAt: { lt: end },
          endAt: { gt: start },
        },
        select: { startAt: true, endAt: true, status: true },
      }),
      prisma.timeBlock.findMany({
        where: {
          startAt: { lt: end },
          endAt: { gt: start },
        },
        select: { startAt: true, endAt: true },
      }),
    ]);

    const slots = generateAvailableSlots({
      dateStr: date,
      durationMin,
      schedule,
      appointments,
      timeBlocks,
      now,
      isEmergencyClosed: false,
    });

    return NextResponse.json({
      date,
      durationMin,
      isEmergencyClosed: false,
      emergencyReason: null,
      isOpen: schedule?.isOpen ?? false,
      slots,
    });
  } catch (error) {
    console.error("GET /api/availability error:", error);
    return NextResponse.json({ error: "Erro ao calcular horários disponíveis." }, { status: 500 });
  }
}
