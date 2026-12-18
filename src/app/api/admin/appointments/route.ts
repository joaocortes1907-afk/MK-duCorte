import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { walkInAppointmentSchema } from "@/lib/validators";
import { hasScheduleConflict } from "@/domain/slots";
import { ACTIVE_OCCUPYING_STATUSES } from "@/domain/types";
import { getShopDayBounds, parseShopDateTime } from "@/lib/timezone";
import { generateBookingCode } from "@/lib/booking-code";

export async function POST(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = walkInAppointmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const { serviceIds, date, time, clientName, clientPhone, allowOverlap } = parsed.data;
    const uniqueIds = Array.from(new Set(serviceIds));

    const services = await prisma.service.findMany({
      where: { id: { in: uniqueIds } },
    });

    if (services.length !== uniqueIds.length) {
      return NextResponse.json(
        { error: "Um ou mais serviços não foram encontrados." },
        { status: 400 }
      );
    }

    const totalCents = services.reduce((acc, s) => acc + s.priceCents, 0);
    const totalDurationMin = services.reduce((acc, s) => acc + s.durationMin, 0);
    const startAt = parseShopDateTime(date, time);
    const endAt = new Date(startAt.getTime() + totalDurationMin * 60 * 1000);
    const { start: dayStart, end: dayEnd } = getShopDayBounds(date);

    const [existingAppointments, existingBlocks] = await Promise.all([
      prisma.appointment.findMany({
        where: {
          status: { in: [...ACTIVE_OCCUPYING_STATUSES] },
          startAt: { lt: dayEnd },
          endAt: { gt: dayStart },
        },
        select: { startAt: true, endAt: true, status: true },
      }),
      prisma.timeBlock.findMany({
        where: {
          startAt: { lt: dayEnd },
          endAt: { gt: dayStart },
        },
        select: { startAt: true, endAt: true },
      }),
    ]);

    const conflict = hasScheduleConflict({ startAt, endAt }, existingAppointments, existingBlocks);
    if (conflict && !allowOverlap) {
      return NextResponse.json(
        {
          error: "Este horário encosta ou sobrepõe outro agendamento/bloqueio. Confirme se deseja forçar o encaixe.",
          conflict: true,
        },
        { status: 409 }
      );
    }

    let bookingCode = generateBookingCode();
    for (let attempt = 0; attempt < 5; attempt++) {
      const dup = await prisma.appointment.findUnique({ where: { bookingCode } });
      if (!dup) break;
      bookingCode = generateBookingCode();
    }

    const created = await prisma.appointment.create({
      data: {
        bookingCode,
        barberId: session.barberId,
        clientName,
        clientPhone,
        startAt,
        endAt,
        totalCents,
        totalDurationMin,
        status: "CONFIRMED",
        source: "WALK_IN",
        services: {
          create: services.map((s) => ({
            serviceId: s.id,
            serviceName: s.name,
            priceCents: s.priceCents,
            durationMin: s.durationMin,
          })),
        },
      },
      include: { services: true },
    });

    return NextResponse.json({ appointment: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/appointments error:", error);
    return NextResponse.json({ error: "Erro ao criar encaixe manual." }, { status: 500 });
  }
}
