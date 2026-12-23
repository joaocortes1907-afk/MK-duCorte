import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const [settings, businessHours, services, barbers] = await Promise.all([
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
    ]);

    if (!settings) {
      return NextResponse.json(
        { error: "Configurações da barbearia não encontradas. Execute o seed do banco." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      shop: {
        ...settings,
        paymentMethodsList: settings.paymentMethods.split(",").map((s) => s.trim()).filter(Boolean),
        amenitiesList: settings.amenities.split(",").map((s) => s.trim()).filter(Boolean),
      },
      businessHours,
      services,
      barbers,
    });
  } catch (error) {
    console.error("GET /api/shop error:", error);
    return NextResponse.json({ error: "Erro ao carregar dados da barbearia." }, { status: 500 });
  }
}
