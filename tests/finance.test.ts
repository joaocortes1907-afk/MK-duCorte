import { describe, it, expect } from "vitest";
import { calculateFinanceKpis } from "@/domain/finance";

describe("Agregações Financeiras em Centavos", () => {
  it("retorna Ticket Médio = 0 (sem NaN) quando não há atendimentos concluídos", () => {
    const kpis = calculateFinanceKpis([], [{ amountCents: 5000, date: new Date() }]);

    expect(kpis.grossRevenueCents).toBe(0);
    expect(kpis.expensesCents).toBe(5000);
    expect(kpis.netProfitCents).toBe(-5000);
    expect(kpis.completedCount).toBe(0);
    expect(kpis.averageTicketCents).toBe(0);
    expect(Number.isNaN(kpis.averageTicketCents)).toBe(false);
    expect(kpis.paymentBreakdown.every((p) => p.percentage === 0)).toBe(true);
  });

  it("calcula corretamente faturamento, despesas, lucro líquido, ticket médio e percentuais por pagamento", () => {
    const now = new Date();
    const completed = [
      { totalCents: 4000, paymentMethod: "PIX", paidAt: now },
      { totalCents: 7000, paymentMethod: "PIX", paidAt: now },
      { totalCents: 15000, paymentMethod: "CREDIT_CARD", paidAt: now },
      { totalCents: 3000, paymentMethod: "DEBIT_CARD", paidAt: now },
      { totalCents: 11000, paymentMethod: "CASH", paidAt: now },
    ];
    const expenses = [
      { amountCents: 10000, date: now },
      { amountCents: 2500, date: now },
    ];

    const kpis = calculateFinanceKpis(completed, expenses);

    expect(kpis.grossRevenueCents).toBe(40000); // R$ 400,00
    expect(kpis.expensesCents).toBe(12500); // R$ 125,00
    expect(kpis.netProfitCents).toBe(27500); // R$ 275,00
    expect(kpis.completedCount).toBe(5);
    expect(kpis.averageTicketCents).toBe(8000); // R$ 80,00

    const pix = kpis.paymentBreakdown.find((p) => p.method === "PIX")!;
    const credit = kpis.paymentBreakdown.find((p) => p.method === "CREDIT_CARD")!;
    expect(pix.totalCents).toBe(11000);
    expect(pix.count).toBe(2);
    expect(pix.percentage).toBe(27.5);
    expect(credit.totalCents).toBe(15000);
    expect(credit.percentage).toBe(37.5);
  });
});
