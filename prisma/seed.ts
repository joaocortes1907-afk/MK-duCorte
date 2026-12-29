import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { parseShopDateTime, toShopDateString, addDaysToDateString } from "../src/lib/timezone";

const prisma = new PrismaClient();

const INITIAL_SERVICES = [
  { name: "Barba", priceCents: 3000, durationMin: 15, sortOrder: 1 },
  { name: "Corte", priceCents: 4000, durationMin: 30, sortOrder: 2 },
  { name: "Corte + Barba", priceCents: 7000, durationMin: 60, sortOrder: 3 },
  { name: "Corte + Barba + Sobrancelha", priceCents: 8000, durationMin: 60, sortOrder: 4 },
  { name: "Corte + Luzes", priceCents: 15000, durationMin: 60, sortOrder: 5 },
  { name: "Corte + Nevou", priceCents: 18000, durationMin: 60, sortOrder: 6 },
  { name: "Corte + Pigmentação", priceCents: 7000, durationMin: 60, sortOrder: 7 },
];

async function main() {
  console.log("Iniciando seed da Barbearia MK duCorte...");

  // 1. ShopSettings
  await prisma.shopSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      name: "MK duCorte",
      rating: 5.0,
      address: "Quadra ARSO 121, Avenida LO 27, 20 — Plano Diretor Sul, Palmas/TO (CEP 77019-421)",
      mapsUrl:
        "https://www.google.com/maps/search/?api=1&query=Quadra+ARSO+121+Avenida+LO+27+20+Plano+Diretor+Sul+Palmas+TO+77019-421",
      phone: "5563984285282",
      timezone: "America/Araguaina",
      minCancelNoticeMin: 120,
      isEmergencyClosed: false,
      emergencyReason: null,
      paymentMethods: "Pix,Cartão de Crédito,Cartão de Débito,Dinheiro",
      amenities: "Wi-Fi,Estacionamento,Acessibilidade,Atende crianças",
    },
  });

  // 2. Barber Admin
  const passwordHash = await bcrypt.hash("Mk@123456", 10);
  const adminBarber = await prisma.barber.upsert({
    where: { email: "admin@mkducorte.com.br" },
    update: {
      name: "Mikael",
      commissionPct: 100,
      productCommissionPct: 100,
      sortOrder: 1,
    },
    create: {
      name: "Mikael",
      email: "admin@mkducorte.com.br",
      passwordHash,
      role: "ADMIN",
      commissionPct: 100,
      productCommissionPct: 100,
      sortOrder: 1,
      isActive: true,
    },
  });

  // 2b. 3 Barbeiros adicionais da equipe (editáveis na aba Equipe)
  const teamBarbers = [
    { name: "Barbeiro 2", email: "barbeiro2@mkducorte.com.br", sortOrder: 2 },
    { name: "Barbeiro 3", email: "barbeiro3@mkducorte.com.br", sortOrder: 3 },
    { name: "Barbeiro 4", email: "barbeiro4@mkducorte.com.br", sortOrder: 4 },
  ];
  for (const member of teamBarbers) {
    await prisma.barber.upsert({
      where: { email: member.email },
      update: {},
      create: {
        name: member.name,
        email: member.email,
        passwordHash,
        role: "BARBER",
        commissionPct: 50,
        productCommissionPct: 50,
        sortOrder: member.sortOrder,
        isActive: true,
      },
    });
  }

  // 3. BusinessHours (0=Domingo fechado, 1..6=Segunda a Sábado 09:00-20:00)
  for (let dayOfWeek = 0; dayOfWeek <= 6; dayOfWeek++) {
    await prisma.businessHours.upsert({
      where: { dayOfWeek },
      update: {},
      create: {
        dayOfWeek,
        isOpen: dayOfWeek !== 0,
        openTime: "09:00",
        lunchStart: null,
        lunchEnd: null,
        closeTime: "20:00",
      },
    });
  }

  // 4. 7 Initial Services
  const existingServices = await prisma.service.findMany();
  const servicesByName = new Map<string, { id: string; name: string; priceCents: number; durationMin: number }>();

  for (const s of INITIAL_SERVICES) {
    const found = existingServices.find((e) => e.name === s.name);
    if (found) {
      servicesByName.set(found.name, found);
    } else {
      const created = await prisma.service.create({ data: s });
      servicesByName.set(created.name, created);
    }
  }

  // 5. Realistic Demo Appointments, TimeBlock & Expenses (only if empty)
  const existingAppointmentsCount = await prisma.appointment.count();
  if (existingAppointmentsCount === 0) {
    const todayStr = toShopDateString(new Date());
    const yesterdayStr = addDaysToDateString(todayStr, -1);
    const twoDaysAgoStr = addDaysToDateString(todayStr, -2);
    const tomorrowStr = addDaysToDateString(todayStr, 1);

    const sBarba = servicesByName.get("Barba")!;
    const sCorte = servicesByName.get("Corte")!;
    const sCorteBarba = servicesByName.get("Corte + Barba")!;
    const sCorteBarbaSobr = servicesByName.get("Corte + Barba + Sobrancelha")!;
    const sLuzes = servicesByName.get("Corte + Luzes")!;
    const sNevou = servicesByName.get("Corte + Nevou")!;
    const sPigmentacao = servicesByName.get("Corte + Pigmentação")!;

    const demoAppointments = [
      // Concluídos nos últimos dias (cobrindo os 4 métodos de pagamento)
      {
        bookingCode: "MK-10A1",
        clientName: "Lucas Ferreira",
        clientPhone: "5563991234501",
        dateStr: twoDaysAgoStr,
        timeStr: "10:00",
        services: [sCorteBarba],
        status: "COMPLETED",
        paymentMethod: "PIX",
        source: "ONLINE",
      },
      {
        bookingCode: "MK-10B2",
        clientName: "Rafael Oliveira",
        clientPhone: "5563991234502",
        dateStr: twoDaysAgoStr,
        timeStr: "14:00",
        services: [sLuzes],
        status: "COMPLETED",
        paymentMethod: "CREDIT_CARD",
        source: "ONLINE",
      },
      {
        bookingCode: "MK-10C3",
        clientName: "Matheus Silva",
        clientPhone: "5563991234503",
        dateStr: yesterdayStr,
        timeStr: "11:00",
        services: [sCorteBarbaSobr],
        status: "COMPLETED",
        paymentMethod: "DEBIT_CARD",
        source: "ONLINE",
      },
      {
        bookingCode: "MK-10D4",
        clientName: "Gabriel Costa",
        clientPhone: "5563991234504",
        dateStr: yesterdayStr,
        timeStr: "16:30",
        services: [sNevou],
        status: "COMPLETED",
        paymentMethod: "PIX",
        source: "WALK_IN",
      },
      {
        bookingCode: "MK-10E5",
        clientName: "Bruno Almeida",
        clientPhone: "5563991234505",
        dateStr: todayStr,
        timeStr: "09:30",
        services: [sCorte],
        status: "COMPLETED",
        paymentMethod: "CASH",
        source: "ONLINE",
      },
      {
        bookingCode: "MK-10F6",
        clientName: "Pedro Henrique",
        clientPhone: "5563991234506",
        dateStr: todayStr,
        timeStr: "11:00",
        services: [sPigmentacao],
        status: "COMPLETED",
        paymentMethod: "PIX",
        source: "ONLINE",
      },
      // Em atendimento / Confirmados hoje e amanhã
      {
        bookingCode: "MK-20A7",
        clientName: "Thiago Mendes",
        clientPhone: "5563991234507",
        dateStr: todayStr,
        timeStr: "15:00",
        services: [sCorteBarba],
        status: "IN_CHAIR",
        paymentMethod: null,
        source: "ONLINE",
      },
      {
        bookingCode: "MK-20B8",
        clientName: "Gustavo Rocha",
        clientPhone: "5563991234508",
        dateStr: todayStr,
        timeStr: "17:00",
        services: [sCorte, sBarba],
        status: "CONFIRMED",
        paymentMethod: null,
        source: "ONLINE",
      },
      {
        bookingCode: "MK-20C9",
        clientName: "Diego Santana",
        clientPhone: "5563991234509",
        dateStr: tomorrowStr,
        timeStr: "10:00",
        services: [sCorteBarbaSobr],
        status: "CONFIRMED",
        paymentMethod: null,
        source: "ONLINE",
      },
      {
        bookingCode: "MK-20D0",
        clientName: "Felipe Nogueira",
        clientPhone: "5563991234510",
        dateStr: tomorrowStr,
        timeStr: "14:30",
        services: [sCorte],
        status: "CONFIRMED",
        paymentMethod: null,
        source: "ONLINE",
      },
    ];

    for (const item of demoAppointments) {
      const totalCents = item.services.reduce((acc, s) => acc + s.priceCents, 0);
      const totalDurationMin = item.services.reduce((acc, s) => acc + s.durationMin, 0);
      const startAt = parseShopDateTime(item.dateStr, item.timeStr);
      const endAt = new Date(startAt.getTime() + totalDurationMin * 60 * 1000);
      const paidAt = item.status === "COMPLETED" ? endAt : null;

      await prisma.appointment.create({
        data: {
          bookingCode: item.bookingCode,
          barberId: adminBarber.id,
          clientName: item.clientName,
          clientPhone: item.clientPhone,
          startAt,
          endAt,
          totalCents,
          totalDurationMin,
          status: item.status,
          paymentMethod: item.paymentMethod,
          paidAt,
          source: item.source,
          services: {
            create: item.services.map((s) => ({
              serviceId: s.id,
              serviceName: s.name,
              priceCents: s.priceCents,
              durationMin: s.durationMin,
            })),
          },
        },
      });
    }

    // 1 TimeBlock de demonstração hoje (12:30 - 13:30)
    await prisma.timeBlock.create({
      data: {
        barberId: adminBarber.id,
        startAt: parseShopDateTime(todayStr, "12:30"),
        endAt: parseShopDateTime(todayStr, "13:30"),
        reason: "Intervalo de almoço",
      },
    });
  }

  const existingExpensesCount = await prisma.expense.count();
  if (existingExpensesCount === 0) {
    const todayStr = toShopDateString(new Date());
    const yesterdayStr = addDaysToDateString(todayStr, -1);
    const twoDaysAgoStr = addDaysToDateString(todayStr, -2);

    await prisma.expense.createMany({
      data: [
        {
          description: "Reposição de pomadas, lâminas e pós-barba",
          category: "Produtos e Insumos",
          amountCents: 14500,
          date: parseShopDateTime(twoDaysAgoStr, "12:00"),
        },
        {
          description: "Conta de energia elétrica da barbearia",
          category: "Energia / Água / Internet",
          amountCents: 18000,
          date: parseShopDateTime(yesterdayStr, "12:00"),
        },
        {
          description: "Café e água mineral para clientes",
          category: "Outros",
          amountCents: 4500,
          date: parseShopDateTime(todayStr, "12:00"),
        },
      ],
    });
  }

  const existingRewardsCount = await prisma.loyaltyReward.count();
  if (existingRewardsCount === 0) {
    await prisma.loyaltyReward.createMany({
      data: [
        {
          name: "Barba Grátis",
          description: "Resgate 1 serviço de Barba por conta da casa (desconto de R$ 30,00).",
          pointsCost: 200,
          discountCents: 3000,
          isActive: true,
          sortOrder: 1,
        },
        {
          name: "Corte Grátis",
          description: "Resgate 1 serviço de Corte por conta da casa (desconto de R$ 40,00).",
          pointsCost: 300,
          discountCents: 4000,
          isActive: true,
          sortOrder: 2,
        },
      ],
    });
  }

  const existingProductsCount = await prisma.product.count();
  if (existingProductsCount === 0) {
    await prisma.product.createMany({
      data: [
        {
          name: "Pomada Modeladora Matte",
          description: "Fixação forte com efeito seco natural.",
          priceCents: 4500,
          stockQty: 15,
          isActive: true,
          sortOrder: 1,
        },
        {
          name: "Óleo para Barba",
          description: "Hidratação e maciez para barba alinhada.",
          priceCents: 4000,
          stockQty: 12,
          isActive: true,
          sortOrder: 2,
        },
        {
          name: "Balm Hidratante Pós-Barba",
          description: "Acalma a pele e controla fios rebeldes.",
          priceCents: 3500,
          stockQty: 10,
          isActive: true,
          sortOrder: 3,
        },
        {
          name: "Shampoo 3 em 1",
          description: "Limpeza prática para cabelo, barba e rosto.",
          priceCents: 3800,
          stockQty: 10,
          isActive: true,
          sortOrder: 4,
        },
      ],
    });
  }

  console.log("Seed da MK duCorte concluído com sucesso!");
}

main()
  .catch((err) => {
    console.error("Erro no seed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
