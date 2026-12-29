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

    const isOwner = session.role === "ADMIN";
    const rawBarberId = searchParams.get("barberId")?.trim() || null;
    const filterBarberId = !isOwner
      ? session.barberId
      : rawBarberId && rawBarberId !== "ALL"
        ? rawBarberId
        : null;

    const bounds =
      view === "week"
        ? getShopWeekBounds(dateStr)
        : { ...getShopDayBounds(dateStr), startDateStr: dateStr, endDateStr: dateStr };

    const [appointments, timeBlocks, settings, services, products, rewards, barbers] =
      await Promise.all([
        prisma.appointment.findMany({
          where: {
            ...(filterBarberId ? { barberId: filterBarberId } : {}),
            startAt: { lt: bounds.end },
            endAt: { gt: bounds.start },
          },
          include: {
            services: true,
            products: true,
            barber: { select: { id: true, name: true } },
          },
          orderBy: { startAt: "asc" },
        }),
        prisma.timeBlock.findMany({
          where: {
            ...(filterBarberId ? { barberId: filterBarberId } : {}),
            startAt: { lt: bounds.end },
            endAt: { gt: bounds.start },
          },
          include: {
            barber: { select: { id: true, name: true } },
          },
          orderBy: { startAt: "asc" },
        }),
        prisma.shopSettings.findUnique({ where: { id: "default" } }),
        prisma.service.findMany({
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        }),
        prisma.product.findMany({
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        }),
        prisma.loyaltyReward.findMany({
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { pointsCost: "asc" }],
        }),
        prisma.barber.findMany({
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          select: { id: true, name: true, role: true, isActive: true },
        }),
      ]);

    const uniquePhones = Array.from(new Set(appointments.map((a) => a.clientPhone)));
    const uniqueClientIds = Array.from(
      new Set(
        appointments
          .map((a) => a.clientId)
          .filter((id): id is string => typeof id === "string" && id.length > 0)
      )
    );

    const clientOrConditions = [
      ...(uniqueClientIds.length > 0 ? [{ id: { in: uniqueClientIds } }] : []),
      ...(uniquePhones.length > 0 ? [{ phone: { in: uniquePhones } }] : []),
    ];

    const [clients, noShowGroups, customerNotes] = await Promise.all([
      clientOrConditions.length > 0
        ? prisma.client.findMany({
            where: { OR: clientOrConditions },
            select: { id: true, phone: true, loyaltyPoints: true },
          })
        : Promise.resolve([]),
      uniquePhones.length > 0
        ? prisma.appointment.groupBy({
            by: ["clientPhone"],
            where: {
              clientPhone: { in: uniquePhones },
              status: "NO_SHOW",
            },
            _count: { _all: true },
          })
        : Promise.resolve([]),
      uniquePhones.length > 0
        ? prisma.customerNote.findMany({
            where: { phone: { in: uniquePhones } },
          })
        : Promise.resolve([]),
    ]);

    const clientPointsById = new Map<string, number>();
    const clientPointsByPhone = new Map<string, number>();
    for (const c of clients) {
      clientPointsById.set(c.id, c.loyaltyPoints);
      clientPointsByPhone.set(c.phone, c.loyaltyPoints);
    }

    const noShowCountByPhone = new Map<string, number>();
    for (const group of noShowGroups) {
      noShowCountByPhone.set(group.clientPhone, group._count._all);
    }

    const noteByPhone = new Map<string, string>();
    for (const note of customerNotes) {
      noteByPhone.set(note.phone, note.notes);
    }

    const enrichedAppointments = appointments.map((appt) => {
      const points =
        (appt.clientId ? clientPointsById.get(appt.clientId) : undefined) ??
        clientPointsByPhone.get(appt.clientPhone) ??
        null;

      return {
        ...appt,
        barberName: appt.barber?.name ?? null,
        clientLoyaltyPoints: points,
        clientNoShowCount: noShowCountByPhone.get(appt.clientPhone) ?? 0,
        clientNote: noteByPhone.get(appt.clientPhone) ?? null,
      };
    });

    const enrichedTimeBlocks = timeBlocks.map((tb) => ({
      ...tb,
      barberName: tb.barber?.name ?? null,
    }));

    return NextResponse.json({
      view,
      date: dateStr,
      startDate: bounds.startDateStr,
      endDate: bounds.endDateStr,
      isEmergencyClosed: settings?.isEmergencyClosed ?? false,
      emergencyReason: settings?.emergencyReason ?? null,
      appointments: enrichedAppointments,
      timeBlocks: enrichedTimeBlocks,
      services,
      products,
      rewards,
      barbers,
      currentBarber: {
        id: session.barberId,
        name: session.name,
        role: session.role,
      },
    });
  } catch (error) {
    console.error("GET /api/admin/agenda error:", error);
    return NextResponse.json({ error: "Erro ao carregar agenda." }, { status: 500 });
  }
}
