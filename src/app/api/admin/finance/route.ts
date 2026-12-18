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
import { DAY_SHORT_PT } from "@/domain/types";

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

    const [completedAppointments, expenses] = await Promise.all([
      prisma.appointment.findMany({
        where: {
          status: "COMPLETED",
          paidAt: { gte: start, lt: end },
        },
        include: { services: true },
        orderBy: { paidAt: "desc" },
      }),
      prisma.expense.findMany({
        where: {
          date: { gte: start, lt: end },
        },
        orderBy: { date: "desc" },
      }),
    ]);

    const kpis = calculateFinanceKpis(completedAppointments, expenses);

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

    return NextResponse.json({
      period,
      date: dateStr,
      rangeLabel,
      kpis,
      series,
      expenses,
      recentCompleted: completedAppointments.slice(0, 20),
    });
  } catch (error) {
    console.error("GET /api/admin/finance error:", error);
    return NextResponse.json({ error: "Erro ao carregar dashboard financeiro." }, { status: 500 });
  }
}
