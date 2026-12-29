import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientSession } from "@/lib/client-auth";
import { canClientCancelAppointment } from "@/domain/cancellation";

export async function GET() {
  const session = await getClientSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const settings = await prisma.shopSettings.findUnique({ where: { id: "default" } });
  const minCancelNoticeMin = settings?.minCancelNoticeMin ?? 120;

  const appointments = await prisma.appointment.findMany({
    where: {
      OR: [{ clientId: session.clientId }, { clientPhone: session.phone }],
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

  return NextResponse.json({ appointments: enriched });
}
