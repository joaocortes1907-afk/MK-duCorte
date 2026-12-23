import { prisma } from "@/lib/prisma";
import { toShopDateString } from "@/lib/timezone";
import { getClientSession } from "@/lib/client-auth";
import { BookingClient } from "@/components/public/BookingClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, businessHours, services, barbers, clientSession] = await Promise.all([
    prisma.shopSettings.findUnique({ where: { id: "default" } }),
    prisma.businessHours.findMany({ orderBy: { dayOfWeek: "asc" } }),
    prisma.service.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.barber.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: { id: true, name: true, role: true },
    }),
    getClientSession(),
  ]);

  const shop = {
    id: settings?.id ?? "default",
    name: settings?.name ?? "MK duCorte",
    rating: settings?.rating ?? 5.0,
    address:
      settings?.address ??
      "Quadra ARSO 121, Avenida LO 27, 20 — Plano Diretor Sul, Palmas/TO (CEP 77019-421)",
    mapsUrl:
      settings?.mapsUrl ??
      "https://www.google.com/maps/search/?api=1&query=Quadra+ARSO+121+Avenida+LO+27+20+Plano+Diretor+Sul+Palmas+TO+77019-421",
    phone: settings?.phone ?? "5563984285282",
    timezone: settings?.timezone ?? "America/Araguaina",
    minCancelNoticeMin: settings?.minCancelNoticeMin ?? 120,
    isEmergencyClosed: settings?.isEmergencyClosed ?? false,
    emergencyReason: settings?.emergencyReason ?? null,
    paymentMethodsList: (
      settings?.paymentMethods ?? "Pix,Cartão de Crédito,Cartão de Débito,Dinheiro"
    )
      .split(",")
      .map((s: string) => s.trim())
      .filter(Boolean),
    amenitiesList: (
      settings?.amenities ?? "Wi-Fi,Estacionamento,Acessibilidade,Atende crianças"
    )
      .split(",")
      .map((s: string) => s.trim())
      .filter(Boolean),
  };

  return (
    <BookingClient
      shop={shop}
      businessHours={businessHours}
      services={services}
      barbers={barbers}
      todayDateStr={toShopDateString(new Date())}
      initialClient={
        clientSession
          ? { name: clientSession.name, phone: clientSession.phone }
          : null
      }
    />
  );
}
