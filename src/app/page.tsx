import { prisma } from "@/lib/prisma";
import { toShopDateString } from "@/lib/timezone";
import { getClientSession } from "@/lib/client-auth";
import { BookingClient } from "@/components/public/BookingClient";

export const dynamic = "force-dynamic";

function formatPublicReviewerName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) {
    return parts[0] ?? "Cliente";
  }
  const firstName = parts[0];
  const lastInitial = parts[parts.length - 1][0]?.toUpperCase();
  return lastInitial ? `${firstName} ${lastInitial}.` : firstName;
}

export default async function HomePage() {
  const [settings, businessHours, services, barbers, reviewStats, rawRecentReviews, clientSession] =
    await Promise.all([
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
      prisma.barberReview.groupBy({
        by: ["barberId"],
        _avg: { rating: true },
        _count: { _all: true },
      }),
      prisma.barberReview.findMany({
        orderBy: { createdAt: "desc" },
        take: 6,
        include: { barber: { select: { name: true } } },
      }),
      getClientSession(),
    ]);

  const reviewByBarber = new Map<string, { avgRating: number | null; reviewCount: number }>();
  for (const stat of reviewStats) {
    reviewByBarber.set(stat.barberId, {
      avgRating: stat._avg.rating !== null ? Math.round(stat._avg.rating * 10) / 10 : null,
      reviewCount: stat._count._all,
    });
  }

  const barbersWithReviews = barbers.map((b) => {
    const stats = reviewByBarber.get(b.id);
    return {
      ...b,
      avgRating: stats?.avgRating ?? null,
      reviewCount: stats?.reviewCount ?? 0,
    };
  });

  const recentReviews = rawRecentReviews.map((r) => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    clientName: formatPublicReviewerName(r.clientName),
    barberName: r.barber?.name ?? "Barbeiro",
    createdAt: r.createdAt.toISOString(),
  }));

  const shop = {
    id: settings?.id ?? "default",
    name: settings?.name ?? "MK duCorte",
    rating: settings?.rating ?? 5.0,
    address:
      settings?.address ??
      "Quadra ARSO 121, Avenida LO 27, 20 — Plano Diretor Sul, Palmas/TO (CEP 77019-421)",
    mapsUrl: "https://maps.app.goo.gl/Videe1BRpgifhCYG9",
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
      barbers={barbersWithReviews}
      recentReviews={recentReviews}
      todayDateStr={toShopDateString(new Date())}
      initialClient={
        clientSession
          ? { name: clientSession.name, phone: clientSession.phone }
          : null
      }
    />
  );
}
