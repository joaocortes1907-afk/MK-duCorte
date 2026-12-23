import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateAvailableSlots, type AvailableSlot } from "@/domain/slots";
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
    const rawBarberId = searchParams.get("barberId")?.trim() || null;
    const specificBarberId = rawBarberId && rawBarberId !== "ANY" ? rawBarberId : null;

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

    if (specificBarberId) {
      const barber = await prisma.barber.findFirst({
        where: { id: specificBarberId, isActive: true },
        select: { id: true },
      });

      if (!barber) {
        return NextResponse.json(
          { error: "Barbeiro não encontrado ou indisponível." },
          { status: 404 }
        );
      }

      const [schedule, appointments, timeBlocks] = await Promise.all([
        prisma.businessHours.findUnique({ where: { dayOfWeek } }),
        prisma.appointment.findMany({
          where: {
            barberId: specificBarberId,
            status: { in: [...ACTIVE_OCCUPYING_STATUSES] },
            startAt: { lt: end },
            endAt: { gt: start },
          },
          select: { startAt: true, endAt: true, status: true },
        }),
        prisma.timeBlock.findMany({
          where: {
            barberId: specificBarberId,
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
        barberId: specificBarberId,
        isEmergencyClosed: false,
        emergencyReason: null,
        isOpen: schedule?.isOpen ?? false,
        slots,
      });
    }

    const activeBarbers = await prisma.barber.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: { id: true },
    });

    const activeBarberIds = activeBarbers.map((b) => b.id);

    const [schedule, appointments, timeBlocks] = await Promise.all([
      prisma.businessHours.findUnique({ where: { dayOfWeek } }),
      activeBarberIds.length > 0
        ? prisma.appointment.findMany({
            where: {
              barberId: { in: activeBarberIds },
              status: { in: [...ACTIVE_OCCUPYING_STATUSES] },
              startAt: { lt: end },
              endAt: { gt: start },
            },
            select: { barberId: true, startAt: true, endAt: true, status: true },
          })
        : Promise.resolve([]),
      activeBarberIds.length > 0
        ? prisma.timeBlock.findMany({
            where: {
              barberId: { in: activeBarberIds },
              startAt: { lt: end },
              endAt: { gt: start },
            },
            select: { barberId: true, startAt: true, endAt: true },
          })
        : Promise.resolve([]),
    ]);

    const slotByTime = new Map<string, AvailableSlot>();

    for (const barber of activeBarbers) {
      const barberAppointments = appointments.filter((a) => a.barberId === barber.id);
      const barberBlocks = timeBlocks.filter((tb) => tb.barberId === barber.id);

      const barberSlots = generateAvailableSlots({
        dateStr: date,
        durationMin,
        schedule,
        appointments: barberAppointments,
        timeBlocks: barberBlocks,
        now,
        isEmergencyClosed: false,
      });

      for (const slot of barberSlots) {
        if (!slotByTime.has(slot.time)) {
          slotByTime.set(slot.time, slot);
        }
      }
    }

    const slots = Array.from(slotByTime.values()).sort((a, b) => a.time.localeCompare(b.time));

    return NextResponse.json({
      date,
      durationMin,
      barberId: "ANY",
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
