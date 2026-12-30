import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { lookupAppointmentsSchema } from "@/lib/validators";
import { canClientCancelAppointment } from "@/domain/cancellation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`appointments-lookup:${ip}`, 20, 5 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Muitas consultas em pouco tempo. Aguarde alguns instantes." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
      );
    }

    const body = await request.json();
    const parsed = lookupAppointmentsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Informe WhatsApp e código do agendamento." },
        { status: 400 }
      );
    }

    const pairs =
      "items" in parsed.data
        ? parsed.data.items.map((item) => ({
            phone: item.phone,
            bookingCode: item.bookingCode.toUpperCase(),
          }))
        : [
            {
              phone: parsed.data.phone,
              bookingCode: parsed.data.bookingCode.toUpperCase(),
            },
          ];

    const settings = await prisma.shopSettings.findUnique({ where: { id: "default" } });
    const minCancelNoticeMin = settings?.minCancelNoticeMin ?? 120;

    const appointments = await prisma.appointment.findMany({
      where: {
        OR: pairs.map((p) => ({
          bookingCode: p.bookingCode,
          clientPhone: p.phone,
        })),
      },
      include: {
        services: true,
        barber: { select: { id: true, name: true } },
        review: { select: { id: true, rating: true, comment: true, createdAt: true } },
      },
      orderBy: { startAt: "desc" },
    });

    const now = new Date();
    const enriched = appointments.map((appt) => {
      const cancelCheck = canClientCancelAppointment(
        appt.startAt,
        appt.status,
        minCancelNoticeMin,
        now
      );
      return {
        ...appt,
        barberId: appt.barberId,
        barberName: appt.barber?.name ?? null,
        canCancelOnline: cancelCheck.allowed,
        cancelBlockReason: cancelCheck.reason ?? null,
      };
    });

    return NextResponse.json({
      appointments: enriched,
      minCancelNoticeMin,
      shopPhone: settings?.phone ?? "5563984285282",
    });
  } catch (error) {
    console.error("POST /api/appointments/lookup error:", error);
    return NextResponse.json({ error: "Erro ao consultar agendamentos." }, { status: 500 });
  }
}
