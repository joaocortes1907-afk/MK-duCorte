import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { normalizeBrPhone } from "@/domain/phone";

interface ClientAccumulator {
  phone: string;
  name: string;
  email: string | null;
  isRegistered: boolean;
  loyaltyPoints: number;
  completedVisits: number;
  noShowCount: number;
  totalSpentCents: number;
  lastVisitAt: Date | null;
  nextAppointmentAt: Date | null;
  notes: string;
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const isAdmin = session.role === "ADMIN";
    const [registeredClients, appointments, customerNotes, rewards] = await Promise.all([
      prisma.client.findMany({
        where: isAdmin
          ? undefined
          : {
              appointments: {
                some: { barberId: session.barberId },
              },
            },
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          loyaltyPoints: true,
        },
      }),
      prisma.appointment.findMany({
        where: isAdmin ? undefined : { barberId: session.barberId },
        select: {
          clientId: true,
          clientName: true,
          clientPhone: true,
          status: true,
          totalCents: true,
          startAt: true,
          paidAt: true,
          discountCents: true,
        },
        orderBy: { startAt: "desc" },
      }),
      prisma.customerNote.findMany(),
      isAdmin
        ? prisma.loyaltyReward.findMany({
            orderBy: [{ sortOrder: "asc" }, { pointsCost: "asc" }],
          })
        : Promise.resolve([]),
    ]);

    const now = new Date();
    const noteByPhone = new Map<string, string>();
    for (const note of customerNotes) {
      const normalized = normalizeBrPhone(note.phone) ?? note.phone;
      noteByPhone.set(normalized, note.notes);
    }

    const clientMap = new Map<string, ClientAccumulator>();

    for (const client of registeredClients) {
      const phone = normalizeBrPhone(client.phone) ?? client.phone;
      clientMap.set(phone, {
        phone,
        name: client.name,
        email: client.email,
        isRegistered: true,
        loyaltyPoints: client.loyaltyPoints,
        completedVisits: 0,
        noShowCount: 0,
        totalSpentCents: 0,
        lastVisitAt: null,
        nextAppointmentAt: null,
        notes: noteByPhone.get(phone) ?? "",
      });
    }

    for (const appt of appointments) {
      const phone = normalizeBrPhone(appt.clientPhone) ?? appt.clientPhone;
      let entry = clientMap.get(phone);
      if (!entry) {
        entry = {
          phone,
          name: appt.clientName,
          email: null,
          isRegistered: false,
          loyaltyPoints: 0,
          completedVisits: 0,
          noShowCount: 0,
          totalSpentCents: 0,
          lastVisitAt: null,
          nextAppointmentAt: null,
          notes: noteByPhone.get(phone) ?? "",
        };
        clientMap.set(phone, entry);
      }

      if (appt.status === "COMPLETED") {
        entry.completedVisits += 1;
        entry.totalSpentCents += appt.totalCents;
        const visitDate = appt.paidAt ?? appt.startAt;
        if (!entry.lastVisitAt || visitDate > entry.lastVisitAt) {
          entry.lastVisitAt = visitDate;
        }
      } else if (appt.status === "NO_SHOW") {
        entry.noShowCount += 1;
      } else if (
        (appt.status === "CONFIRMED" || appt.status === "IN_CHAIR") &&
        appt.startAt >= now
      ) {
        if (!entry.nextAppointmentAt || appt.startAt < entry.nextAppointmentAt) {
          entry.nextAppointmentAt = appt.startAt;
        }
      }
    }

    const msPerDay = 1000 * 60 * 60 * 24;
    const clients = Array.from(clientMap.values())
      .map((entry) => ({
        phone: entry.phone,
        name: entry.name,
        email: entry.email,
        isRegistered: entry.isRegistered,
        loyaltyPoints: entry.loyaltyPoints,
        completedVisits: entry.completedVisits,
        noShowCount: entry.noShowCount,
        totalSpentCents: entry.totalSpentCents,
        lastVisitAt: entry.lastVisitAt ? entry.lastVisitAt.toISOString() : null,
        daysSinceLastVisit: entry.lastVisitAt
          ? Math.max(0, Math.floor((now.getTime() - entry.lastVisitAt.getTime()) / msPerDay))
          : null,
        notes: entry.notes,
        nextAppointmentAt: entry.nextAppointmentAt
          ? entry.nextAppointmentAt.toISOString()
          : null,
      }))
      .sort((a, b) => {
        if (a.lastVisitAt && b.lastVisitAt) {
          return b.lastVisitAt.localeCompare(a.lastVisitAt);
        }
        if (a.lastVisitAt) return -1;
        if (b.lastVisitAt) return 1;
        if (b.completedVisits !== a.completedVisits) {
          return b.completedVisits - a.completedVisits;
        }
        return a.name.localeCompare(b.name, "pt-BR");
      });

    return NextResponse.json({
      clients,
      rewards: isAdmin ? rewards : [],
      currentRole: session.role,
    });
  } catch (error) {
    console.error("GET /api/admin/clients error:", error);
    return NextResponse.json({ error: "Erro ao carregar clientes." }, { status: 500 });
  }
}
