import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS, type PaymentMethod } from "./types";

export interface CompletedAppointmentFinanceInput {
  totalCents: number;
  paymentMethod: string | null;
  paidAt: Date | null;
}

export interface ExpenseFinanceInput {
  amountCents: number;
  date: Date;
}

export interface PaymentBreakdownItem {
  method: PaymentMethod;
  label: string;
  totalCents: number;
  count: number;
  percentage: number; // 0..100 rounded to 1 decimal
}

export interface FinanceKpis {
  grossRevenueCents: number;
  expensesCents: number;
  netProfitCents: number;
  completedCount: number;
  averageTicketCents: number;
  paymentBreakdown: PaymentBreakdownItem[];
}

/**
 * Computes financial KPIs strictly in integer cents (never floating-point currency math).
 * Average ticket is safely 0 when completedCount is 0 (never NaN).
 */
export function calculateFinanceKpis(
  completedAppointments: ReadonlyArray<CompletedAppointmentFinanceInput>,
  expenses: ReadonlyArray<ExpenseFinanceInput>
): FinanceKpis {
  let grossRevenueCents = 0;
  const methodTotals: Record<PaymentMethod, { totalCents: number; count: number }> = {
    PIX: { totalCents: 0, count: 0 },
    CREDIT_CARD: { totalCents: 0, count: 0 },
    DEBIT_CARD: { totalCents: 0, count: 0 },
    CASH: { totalCents: 0, count: 0 },
  };

  for (const appt of completedAppointments) {
    grossRevenueCents += appt.totalCents;
    if (appt.paymentMethod && appt.paymentMethod in methodTotals) {
      const m = appt.paymentMethod as PaymentMethod;
      methodTotals[m].totalCents += appt.totalCents;
      methodTotals[m].count += 1;
    }
  }

  let expensesCents = 0;
  for (const exp of expenses) {
    expensesCents += exp.amountCents;
  }

  const netProfitCents = grossRevenueCents - expensesCents;
  const completedCount = completedAppointments.length;
  const averageTicketCents =
    completedCount === 0 ? 0 : Math.round(grossRevenueCents / completedCount);

  const paymentBreakdown: PaymentBreakdownItem[] = PAYMENT_METHODS.map((method) => {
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

  return {
    grossRevenueCents,
    expensesCents,
    netProfitCents,
    completedCount,
    averageTicketCents,
    paymentBreakdown,
  };
}
