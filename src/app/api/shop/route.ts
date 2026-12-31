import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function formatPublicReviewerName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) {
    return parts[0] ?? "Cliente";
  }
  const firstName = parts[0];
  const lastInitial = parts[parts.length - 1][0]?.toUpperCase();
  return lastInitial ? `${firstName} ${lastInitial}.` : firstName;
}

export async function GET() {
  try {
    const [settings, businessHours, services, barbers, reviewStats, rawRecentReviews] =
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
      ]);

    if (!settings) {
      return NextResponse.json(
        { error: "Configurações da barbearia não encontradas. Execute o seed do banco." },
        { status: 500 }
      );
    }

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

    return NextResponse.json({
      shop: {
        ...settings,
        paymentMethodsList: settings.paymentMethods.split(",").map((s) => s.trim()).filter(Boolean),
        amenitiesList: settings.amenities.split(",").map((s) => s.trim()).filter(Boolean),
      },
      businessHours,
      services,
      barbers: barbersWithReviews,
      recentReviews,
    });
  } catch (error) {
    console.error("GET /api/shop error:", error);
    return NextResponse.json({ error: "Erro ao carregar dados da barbearia." }, { status: 500 });
  }
}
