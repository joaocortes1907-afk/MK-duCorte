import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { calculateFinanceKpis } from "@/domain/finance";
import {
  addDaysToDateString,
  getShopDayBounds,
  getShopMonthBounds,
  getShopWeekBounds,
  getShopYearBounds,
  toShopDateString,
  toShopTimeString,
} from "@/lib/timezone";
import { dateRegex } from "@/lib/validators";
import { DAY_SHORT_PT, PAYMENT_METHODS, PAYMENT_METHOD_LABELS, type PaymentMethod } from "@/domain/types";

type FinancePeriod = "day" | "week" | "month" | "year";

const MONTH_SHORT_PT = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

const MONTH_LONG_PT = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

export async function GET(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const { searchParams } = request.nextUrl;
    const rawPeriod = searchParams.get("period");
    const period: FinancePeriod =
      rawPeriod === "day" || rawPeriod === "week" || rawPeriod === "month" || rawPeriod === "year"
        ? rawPeriod
        : "week";
    const rawDate = searchParams.get("date");
    const dateStr = rawDate && dateRegex.test(rawDate) ? rawDate : toShopDateString(new Date());

    const isOwner = session.role === "ADMIN";
    const rawBarberId = searchParams.get("barberId")?.trim() || null;
    const filterBarberId = !isOwner
      ? session.barberId
      : rawBarberId && rawBarberId !== "ALL"
        ? rawBarberId
        : null;

    let start: Date;
    let end: Date;
    let rangeLabel = "";
    const buckets: Array<{ key: string; label: string; revenueCents: number; expensesCents: number }> =
      [];

    if (period === "day") {
      const bounds = getShopDayBounds(dateStr);
      start = bounds.start;
      end = bounds.end;
      const [y, m, d] = dateStr.split("-");
      rangeLabel = `${d}/${m}/${y}`;
      for (let h = 8; h <= 21; h++) {
        const hh = String(h).padStart(2, "0");
        buckets.push({ key: hh, label: `${hh}h`, revenueCents: 0, expensesCents: 0 });
      }
    } else if (period === "week") {
      const bounds = getShopWeekBounds(dateStr);
      start = bounds.start;
      end = bounds.end;
      const [, sm, sd] = bounds.startDateStr.split("-");
      const [, em, ed] = bounds.endDateStr.split("-");
      rangeLabel = `${sd}/${sm} a ${ed}/${em}`;
      for (let i = 0; i < 7; i++) {
        const dayKey = addDaysToDateString(bounds.startDateStr, i);
        const dow = (i + 1) % 7; // 1=Seg .. 6=Sab, 0=Dom
        const [, , dd] = dayKey.split("-");
        buckets.push({
          key: dayKey,
          label: `${DAY_SHORT_PT[dow]} ${dd}`,
          revenueCents: 0,
          expensesCents: 0,
        });
      }
    } else if (period === "month") {
      const bounds = getShopMonthBounds(dateStr);
      start = bounds.start;
      end = bounds.end;
      rangeLabel = `${MONTH_LONG_PT[bounds.month - 1]} de ${bounds.year}`;
      for (let day = 1; day <= bounds.daysInMonth; day++) {
        const key = `${bounds.year}-${String(bounds.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        buckets.push({
          key,
          label: String(day).padStart(2, "0"),
          revenueCents: 0,
          expensesCents: 0,
        });
      }
    } else {
      const bounds = getShopYearBounds(dateStr);
      start = bounds.start;
      end = bounds.end;
      rangeLabel = `${bounds.year}`;
      for (let m = 1; m <= 12; m++) {
        const key = `${bounds.year}-${String(m).padStart(2, "0")}`;
        buckets.push({
          key,
          label: MONTH_SHORT_PT[m - 1],
          revenueCents: 0,
          expensesCents: 0,
        });
      }
    }

    const [allPeriodAppointments, allPeriodProductSales, expenses, allBarbers] = await Promise.all([
      prisma.appointment.findMany({
        where: {
          status: "COMPLETED",
          paidAt: { gte: start, lt: end },
          ...(!isOwner ? { barberId: session.barberId } : {}),
        },
        include: {
          services: true,
          products: true,
          barber: {
            select: {
              id: true,
              name: true,
              role: true,
              commissionPct: true,
              productCommissionPct: true,
            },
          },
        },
        orderBy: { paidAt: "desc" },
      }),
      prisma.productSale.findMany({
        where: {
          soldAt: { gte: start, lt: end },
          ...(!isOwner ? { barberId: session.barberId } : {}),
        },
        include: {
          barber: {
            select: {
              id: true,
              name: true,
              role: true,
              commissionPct: true,
              productCommissionPct: true,
            },
          },
        },
        orderBy: { soldAt: "desc" },
      }),
      isOwner && !filterBarberId
        ? prisma.expense.findMany({
            where: {
              date: { gte: start, lt: end },
            },
            orderBy: { date: "desc" },
          })
        : Promise.resolve([]),
      isOwner
        ? prisma.barber.findMany({
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
            select: {
              id: true,
              name: true,
              role: true,
              commissionPct: true,
              productCommissionPct: true,
              isActive: true,
            },
          })
        : prisma.barber.findMany({
            where: { id: session.barberId },
            select: {
              id: true,
              name: true,
              role: true,
              commissionPct: true,
              productCommissionPct: true,
              isActive: true,
            },
          }),
    ]);

    const completedAppointments = filterBarberId
      ? allPeriodAppointments.filter((a) => a.barberId === filterBarberId)
      : allPeriodAppointments;

    const periodProductSales = filterBarberId
      ? allPeriodProductSales.filter((s) => s.barberId === filterBarberId)
      : allPeriodProductSales;

    const splitAppointmentRevenue = (appt: {
      totalCents: number;
      products: Array<{ unitPriceCents: number; quantity: number }>;
    }) => {
      const apptProductsGross = appt.products.reduce(
        (acc, p) => acc + p.unitPriceCents * p.quantity,
        0
      );
      const apptProductsNet = Math.min(appt.totalCents, apptProductsGross);
      const apptServicesNet = appt.totalCents - apptProductsNet;
      const apptProductUnits = appt.products.reduce((acc, p) => acc + p.quantity, 0);
      return { apptServicesNet, apptProductsNet, apptProductUnits };
    };

    const baseKpis = calculateFinanceKpis(completedAppointments, expenses);

    let serviceRevenueCents = 0;
    let apptProductRevenueCents = 0;
    let productSalesCount = 0;

    for (const appt of completedAppointments) {
      const { apptServicesNet, apptProductsNet, apptProductUnits } = splitAppointmentRevenue(appt);
      serviceRevenueCents += apptServicesNet;
      apptProductRevenueCents += apptProductsNet;
      productSalesCount += apptProductUnits;
    }

    let standaloneProductRevenueCents = 0;
    for (const sale of periodProductSales) {
      standaloneProductRevenueCents += sale.totalCents;
      productSalesCount += sale.quantity;
    }

    const productRevenueCents = apptProductRevenueCents + standaloneProductRevenueCents;
    const grossRevenueCents = baseKpis.grossRevenueCents + standaloneProductRevenueCents;

    const methodTotals: Record<PaymentMethod, { totalCents: number; count: number }> = {
      PIX: { totalCents: 0, count: 0 },
      CREDIT_CARD: { totalCents: 0, count: 0 },
      DEBIT_CARD: { totalCents: 0, count: 0 },
      CASH: { totalCents: 0, count: 0 },
    };

    for (const item of baseKpis.paymentBreakdown) {
      methodTotals[item.method].totalCents += item.totalCents;
      methodTotals[item.method].count += item.count;
    }

    for (const sale of periodProductSales) {
      if (sale.paymentMethod && sale.paymentMethod in methodTotals) {
        const m = sale.paymentMethod as PaymentMethod;
        methodTotals[m].totalCents += sale.totalCents;
        methodTotals[m].count += 1;
      }
    }

    const paymentBreakdown = PAYMENT_METHODS.map((method) => {
      const entry = methodTotals[method];
      const percentage =
        grossRevenueCents === 0
          ? 0
          : Math.round((entry.totalCents / grossRevenueCents) * 1000) / 10;
      return {
        method,
        label: PAYMENT_METHOD_LABELS[method],
        totalCents: entry.totalCents,
        count: entry.count,
        percentage,
      };
    });

    const kpis = {
      ...baseKpis,
      grossRevenueCents,
      serviceRevenueCents,
      productRevenueCents,
      productSalesCount,
      netProfitCents: grossRevenueCents - baseKpis.expensesCents,
      paymentBreakdown,
    };

    const bucketMap = new Map(buckets.map((b) => [b.key, b]));

    const getBucketKey = (dt: Date): string => {
      if (period === "day") {
        return toShopTimeString(dt).slice(0, 2);
      }
      if (period === "week" || period === "month") {
        return toShopDateString(dt);
      }
      return toShopDateString(dt).slice(0, 7);
    };

    for (const appt of completedAppointments) {
      if (!appt.paidAt) continue;
      const key = getBucketKey(appt.paidAt);
      const bucket = bucketMap.get(key);
      if (bucket) {
        bucket.revenueCents += appt.totalCents;
      }
    }

    for (const sale of periodProductSales) {
      const key = getBucketKey(sale.soldAt);
      const bucket = bucketMap.get(key);
      if (bucket) {
        bucket.revenueCents += sale.totalCents;
      }
    }

    for (const exp of expenses) {
      const key = getBucketKey(exp.date);
      const bucket = bucketMap.get(key);
      if (bucket) {
        bucket.expensesCents += exp.amountCents;
      }
    }

    const series = buckets.map((b) => ({
      label: b.label,
      revenueCents: b.revenueCents,
      expensesCents: b.expensesCents,
      profitCents: b.revenueCents - b.expensesCents,
      revenueReais: b.revenueCents / 100,
      expensesReais: b.expensesCents / 100,
      profitReais: (b.revenueCents - b.expensesCents) / 100,
    }));

    const recentCompleted = completedAppointments.slice(0, 20).map((appt) => ({
      ...appt,
      barberName: appt.barber?.name ?? null,
    }));

    const recentProductSales = periodProductSales.slice(0, 20).map((sale) => ({
      ...sale,
      barberName: sale.barber?.name ?? null,
    }));

    if (!isOwner) {
      const myBarber = allBarbers[0];
      const commissionPct = myBarber?.commissionPct ?? 50;
      const productCommissionPct = myBarber?.productCommissionPct ?? 50;
      const serviceCommissionCents = Math.round((serviceRevenueCents * commissionPct) / 100);
      const productCommissionCents = Math.round(
        (productRevenueCents * productCommissionPct) / 100
      );
      const commissionCents = serviceCommissionCents + productCommissionCents;

      return NextResponse.json({
        period,
        date: dateStr,
        rangeLabel,
        currentRole: "BARBER",
        kpis: {
          ...kpis,
          expensesCents: 0,
          teamCommissionsCents: 0,
          netProfitCents: kpis.grossRevenueCents,
        },
        myCommission: {
          commissionPct,
          productCommissionPct,
          serviceRevenueCents,
          productRevenueCents,
          serviceCommissionCents,
          productCommissionCents,
          commissionCents,
        },
        barberBreakdown: [],
        barbers: [],
        series,
        expenses: [],
        recentCompleted,
        recentProductSales,
      });
    }

    const breakdownMap = new Map<
      string,
      {
        barberId: string;
        barberName: string;
        role: string;
        commissionPct: number;
        productCommissionPct: number;
        completedCount: number;
        serviceRevenueCents: number;
        productRevenueCents: number;
        revenueCents: number;
        serviceCommissionCents: number;
        productCommissionCents: number;
        commissionCents: number;
      }
    >();

    for (const b of allBarbers) {
      if (b.isActive) {
        breakdownMap.set(b.id, {
          barberId: b.id,
          barberName: b.name,
          role: b.role,
          commissionPct: b.commissionPct,
          productCommissionPct: b.productCommissionPct,
          completedCount: 0,
          serviceRevenueCents: 0,
          productRevenueCents: 0,
          revenueCents: 0,
          serviceCommissionCents: 0,
          productCommissionCents: 0,
          commissionCents: 0,
        });
      }
    }

    for (const appt of allPeriodAppointments) {
      const { apptServicesNet, apptProductsNet } = splitAppointmentRevenue(appt);
      const existingEntry = breakdownMap.get(appt.barberId);
      if (existingEntry) {
        existingEntry.completedCount += 1;
        existingEntry.serviceRevenueCents += apptServicesNet;
        existingEntry.productRevenueCents += apptProductsNet;
        existingEntry.revenueCents += appt.totalCents;
      } else {
        breakdownMap.set(appt.barberId, {
          barberId: appt.barberId,
          barberName: appt.barber?.name ?? "Barbeiro",
          role: appt.barber?.role ?? "BARBER",
          commissionPct: appt.barber?.commissionPct ?? 50,
          productCommissionPct: appt.barber?.productCommissionPct ?? 50,
          completedCount: 1,
          serviceRevenueCents: apptServicesNet,
          productRevenueCents: apptProductsNet,
          revenueCents: appt.totalCents,
          serviceCommissionCents: 0,
          productCommissionCents: 0,
          commissionCents: 0,
        });
      }
    }

    for (const sale of allPeriodProductSales) {
      const existingEntry = breakdownMap.get(sale.barberId);
      if (existingEntry) {
        existingEntry.productRevenueCents += sale.totalCents;
        existingEntry.revenueCents += sale.totalCents;
      } else {
        breakdownMap.set(sale.barberId, {
          barberId: sale.barberId,
          barberName: sale.barber?.name ?? "Barbeiro",
          role: sale.barber?.role ?? "BARBER",
          commissionPct: sale.barber?.commissionPct ?? 50,
          productCommissionPct: sale.barber?.productCommissionPct ?? 50,
          completedCount: 0,
          serviceRevenueCents: 0,
          productRevenueCents: sale.totalCents,
          revenueCents: sale.totalCents,
          serviceCommissionCents: 0,
          productCommissionCents: 0,
          commissionCents: 0,
        });
      }
    }

    const barberBreakdown = Array.from(breakdownMap.values()).map((entry) => {
      const serviceCommissionCents = Math.round(
        (entry.serviceRevenueCents * entry.commissionPct) / 100
      );
      const productCommissionCents = Math.round(
        (entry.productRevenueCents * entry.productCommissionPct) / 100
      );
      return {
        ...entry,
        serviceCommissionCents,
        productCommissionCents,
        commissionCents: serviceCommissionCents + productCommissionCents,
      };
    });

    const teamCommissionsCents = barberBreakdown
      .filter((b) => b.role !== "ADMIN")
      .reduce((sum, b) => sum + b.commissionCents, 0);

    const adminKpis = {
      ...kpis,
      teamCommissionsCents,
      netProfitCents: !filterBarberId
        ? grossRevenueCents - baseKpis.expensesCents - teamCommissionsCents
        : grossRevenueCents - baseKpis.expensesCents,
    };

    const activeBarbersList = allBarbers
      .filter((b) => b.isActive)
      .map((b) => ({
        id: b.id,
        name: b.name,
        role: b.role,
        commissionPct: b.commissionPct,
        productCommissionPct: b.productCommissionPct,
      }));

    return NextResponse.json({
      period,
      date: dateStr,
      rangeLabel,
      currentRole: "ADMIN",
      kpis: adminKpis,
      barberBreakdown,
      barbers: activeBarbersList,
      series,
      expenses,
      recentCompleted,
      recentProductSales,
    });
  } catch (error) {
    console.error("GET /api/admin/finance error:", error);
    return NextResponse.json({ error: "Erro ao carregar dashboard financeiro." }, { status: 500 });
  }
}
