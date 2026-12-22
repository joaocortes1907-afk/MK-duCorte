"use client";

import { useState, useEffect, useCallback } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  TrendingUp,
  TrendingDown,
  Wallet,
  Scissors,
  Receipt,
  Trash2,
  Pencil,
  Loader2,
  X,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { EXPENSE_CATEGORIES, type PaymentMethod } from "@/domain/types";
import {
  formatCurrencyBRL,
  formatShopDateBR,
  parseCurrencyInputToCents,
} from "@/lib/format";
import { addDaysToDateString } from "@/lib/timezone";

type Period = "day" | "week" | "month" | "year";

interface FinanceResponse {
  period: Period;
  date: string;
  rangeLabel: string;
  kpis: {
    grossRevenueCents: number;
    expensesCents: number;
    netProfitCents: number;
    completedCount: number;
    averageTicketCents: number;
    paymentBreakdown: Array<{
      method: PaymentMethod;
      label: string;
      totalCents: number;
      count: number;
      percentage: number;
    }>;
  };
  series: Array<{
    label: string;
    revenueCents: number;
    expensesCents: number;
    profitCents: number;
    revenueReais: number;
    expensesReais: number;
    profitReais: number;
  }>;
  expenses: Array<{
    id: string;
    description: string;
    category: string;
    amountCents: number;
    date: string;
  }>;
}

function shiftDateByPeriod(dateStr: string, period: Period, dir: -1 | 1): string {
  if (period === "day") return addDaysToDateString(dateStr, dir);
  if (period === "week") return addDaysToDateString(dateStr, dir * 7);
  const [y, m] = dateStr.split("-").map(Number);
  if (period === "month") {
    const dt = new Date(Date.UTC(y, m - 1 + dir, 1));
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-01`;
  }
  return `${y + dir}-01-01`;
}

export function FinanceClient({ initialDate }: { initialDate: string }) {
  const [period, setPeriod] = useState<Period>("week");
  const [date, setDate] = useState(initialDate);
  const [data, setData] = useState<FinanceResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [expDesc, setExpDesc] = useState("");
  const [expCategory, setExpCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [expAmount, setExpAmount] = useState("");
  const [expDate, setExpDate] = useState(initialDate);
  const [expSaving, setExpSaving] = useState(false);
  const [expError, setExpError] = useState<string | null>(null);

  const loadFinance = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/finance?period=${period}&date=${date}`);
      const json = await res.json();
      if (res.ok) setData(json);
    } finally {
      setLoading(false);
    }
  }, [period, date]);

  useEffect(() => {
    loadFinance();
  }, [loadFinance]);

  const openNewExpense = () => {
    setEditingExpenseId(null);
    setExpDesc("");
    setExpCategory(EXPENSE_CATEGORIES[1]);
    setExpAmount("");
    setExpDate(initialDate);
    setExpError(null);
    setShowExpenseModal(true);
  };

  const openEditExpense = (exp: FinanceResponse["expenses"][number]) => {
    setEditingExpenseId(exp.id);
    setExpDesc(exp.description);
    setExpCategory(exp.category);
    setExpAmount((exp.amountCents / 100).toFixed(2).replace(".", ","));
    setExpDate(exp.date.slice(0, 10));
    setExpError(null);
    setShowExpenseModal(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountCents = parseCurrencyInputToCents(expAmount);
    if (amountCents <= 0) {
      setExpError("Informe um valor maior que R$ 0,00.");
      return;
    }

    setExpSaving(true);
    setExpError(null);
    try {
      const url = editingExpenseId
        ? `/api/admin/expenses/${editingExpenseId}`
        : "/api/admin/expenses";
      const method = editingExpenseId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: expDesc,
          category: expCategory,
          amountCents,
          date: expDate,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setExpError(json.error ?? "Erro ao salvar despesa.");
        return;
      }
      setShowExpenseModal(false);
      loadFinance();
    } finally {
      setExpSaving(false);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    if (!window.confirm("Deseja remover esta despesa?")) return;
    const res = await fetch(`/api/admin/expenses/${id}`, { method: "DELETE" });
    if (res.ok) loadFinance();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f2b632]">
            Gestão de Caixa
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Dashboard Financeiro
          </h1>
          <p className="text-xs text-zinc-300">
            Faturamento bruto, despesas, lucro líquido e detalhamento por método de pagamento.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewExpense}
          className="mk-btn-gold inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-5 text-xs font-bold uppercase tracking-wider"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Nova Despesa
        </button>
      </div>

      {/* Period Filters & Navigation */}
      <div className="mk-card-glass flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-full border border-white/15 bg-black/70 p-1">
          {(
            [
              { id: "day", label: "Dia" },
              { id: "week", label: "Semana" },
              { id: "month", label: "Mês" },
              { id: "year", label: "Ano" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPeriod(item.id)}
              className={`min-h-[36px] rounded-full px-3.5 text-xs font-bold uppercase tracking-wider transition ${
                period === item.id
                  ? "bg-[#f2b632] text-black shadow-[0_0_16px_rgba(242,182,50,0.3)]"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDate((prev) => shiftDateByPeriod(prev, period, -1))}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/70 text-zinc-200 transition hover:border-[#f2b632] hover:text-[#f2b632]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="min-w-[130px] text-center text-sm font-bold text-[#f2b632] tabular-nums">
            {data?.rangeLabel ?? "..."}
          </span>
          <button
            type="button"
            onClick={() => setDate((prev) => shiftDateByPeriod(prev, period, 1))}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/70 text-zinc-200 transition hover:border-[#f2b632] hover:text-[#f2b632]"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setDate(initialDate)}
            className="min-h-[40px] rounded-full border border-white/15 bg-black/70 px-3.5 text-xs font-semibold text-zinc-200 transition hover:border-[#f2b632] hover:text-[#f2b632]"
          >
            Atual
          </button>
        </div>
      </div>

      {loading || !data ? (
        <div className="mk-card-glass flex items-center justify-center gap-2 rounded-2xl border py-20 text-sm text-zinc-300">
          <Loader2 className="h-5 w-5 animate-spin text-[#f2b632]" aria-hidden="true" />
          Calculando indicadores...
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="mk-card-glass rounded-2xl border p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-zinc-300">
                <span>Lucro Líquido</span>
                <Wallet className="h-4 w-4 text-[#22C55E]" aria-hidden="true" />
              </div>
              <p
                className={`text-xl font-extrabold tabular-nums ${
                  data.kpis.netProfitCents >= 0 ? "text-[#22C55E]" : "text-[#EF4444]"
                }`}
              >
                {formatCurrencyBRL(data.kpis.netProfitCents)}
              </p>
            </div>

            <div className="mk-card-glass rounded-2xl border p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-zinc-300">
                <span>Faturamento Bruto</span>
                <TrendingUp className="h-4 w-4 text-[#f2b632]" aria-hidden="true" />
              </div>
              <p className="text-xl font-extrabold text-[#f2b632] tabular-nums">
                {formatCurrencyBRL(data.kpis.grossRevenueCents)}
              </p>
            </div>

            <div className="mk-card-glass rounded-2xl border p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-zinc-300">
                <span>Despesas</span>
                <TrendingDown className="h-4 w-4 text-[#EF4444]" aria-hidden="true" />
              </div>
              <p className="text-xl font-extrabold text-[#EF4444] tabular-nums">
                {formatCurrencyBRL(data.kpis.expensesCents)}
              </p>
            </div>

            <div className="mk-card-glass rounded-2xl border p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-zinc-300">
                <span>Atendimentos</span>
                <Scissors className="h-4 w-4 text-[#f2b632]" aria-hidden="true" />
              </div>
              <p className="text-xl font-extrabold text-white tabular-nums">
                {data.kpis.completedCount}
              </p>
            </div>

            <div className="mk-card-glass rounded-2xl border p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-zinc-300">
                <span>Ticket Médio</span>
                <Receipt className="h-4 w-4 text-[#f2b632]" aria-hidden="true" />
              </div>
              <p className="text-xl font-extrabold text-white tabular-nums">
                {formatCurrencyBRL(data.kpis.averageTicketCents)}
              </p>
            </div>
          </div>

          {/* Chart & Payment Breakdown */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="mk-card-glass lg:col-span-8 rounded-2xl border p-5 space-y-4">
              <div>
                <h2 className="text-base font-bold text-white">Evolução no Período</h2>
                <p className="text-xs text-zinc-300">
                  Comparativo entre Faturamento Bruto (dourado) e Despesas (vermelho).
                </p>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.series} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#242428" vertical={false} />
                    <XAxis dataKey="label" stroke="#A1A1AA" fontSize={11} tickLine={false} />
                    <YAxis
                      stroke="#A1A1AA"
                      fontSize={11}
                      tickLine={false}
                      tickFormatter={(v) => `R$${v}`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#111113",
                        borderColor: "rgba(242,182,50,0.4)",
                        borderRadius: "12px",
                        fontSize: "12px",
                        color: "#FAFAFA",
                      }}
                      formatter={(value: number, name: string) => [
                        formatCurrencyBRL(Math.round(value * 100)),
                        name === "revenueReais" ? "Faturamento" : "Despesas",
                      ]}
                    />
                    <Bar dataKey="revenueReais" name="revenueReais" fill="#f2b632" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="expensesReais" name="expensesReais" fill="#EF4444" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="mk-card-glass lg:col-span-4 rounded-2xl border p-5 space-y-4">
              <div>
                <h2 className="text-base font-bold text-white">Métodos de Pagamento</h2>
                <p className="text-xs text-zinc-300">Distribuição do faturamento concluído.</p>
              </div>

              <div className="space-y-3.5">
                {data.kpis.paymentBreakdown.map((item) => (
                  <div key={item.method} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-zinc-200">{item.label}</span>
                      <span className="font-bold text-[#f2b632] tabular-nums">
                        {formatCurrencyBRL(item.totalCents)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-black/75 border border-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#d49217] via-[#f2b632] to-[#ffe799] transition-all"
                        style={{ width: `${Math.min(100, item.percentage)}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] text-zinc-400 tabular-nums">
                      <span>{item.count} atendimento(s)</span>
                      <span>{item.percentage.toFixed(1)}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Expenses Table / List */}
          <section className="mk-card-glass rounded-2xl border p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">
                Despesas do Período ({data.expenses.length})
              </h2>
            </div>

            {data.expenses.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 p-8 text-center text-xs text-zinc-400">
                Nenhuma despesa registrada neste período.
              </div>
            ) : (
              <div className="divide-y divide-[#242428]">
                {data.expenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-white">{exp.description}</p>
                      <p className="text-xs text-zinc-400">
                        {exp.category} · {formatShopDateBR(exp.date)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#EF4444] tabular-nums">
                        - {formatCurrencyBRL(exp.amountCents)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditExpense(exp)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#242428] bg-[#18181B] text-zinc-300 transition hover:border-[#3A3A42] hover:text-white"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteExpense(exp.id)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#242428] bg-[#18181B] text-[#EF4444] transition hover:border-[#EF4444]/50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* Modal: Nova / Editar Despesa */}
      {showExpenseModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="mk-card-glass w-full max-w-md rounded-2xl border p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                {editingExpenseId ? "Editar Despesa" : "Lançar Despesa"}
              </h2>
              <button
                type="button"
                aria-label="Fechar modal"
                onClick={() => setShowExpenseModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {expError && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200">
                {expError}
              </div>
            )}
            <form onSubmit={handleSaveExpense} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Descrição
                </label>
                <input
                  type="text"
                  required
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  placeholder="Ex: Compra de lâminas e pomadas"
                  className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Categoria
                </label>
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-white focus:outline-none"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Valor (R$)
                  </label>
                  <input
                    type="text"
                    required
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    placeholder="120,00"
                    className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white tabular-nums placeholder:text-zinc-500 focus:border-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Data
                  </label>
                  <input
                    type="date"
                    required
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white tabular-nums focus:border-white focus:outline-none"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={expSaving}
                className="mk-btn-gold w-full min-h-[46px] rounded-full text-xs font-bold uppercase tracking-wider disabled:opacity-50"
              >
                {expSaving ? "Salvando..." : "Salvar Despesa"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
