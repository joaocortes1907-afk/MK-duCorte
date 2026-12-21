"use client";

import { useState, useEffect } from "react";
import { Save, Loader2, CheckCircle2, ShieldAlert } from "lucide-react";
import { DAY_NAMES_PT } from "@/domain/types";

interface BusinessHourRow {
  dayOfWeek: number;
  isOpen: boolean;
  openTime: string;
  lunchStart: string | null;
  lunchEnd: string | null;
  closeTime: string;
}

export function HoursClient() {
  const [hours, setHours] = useState<BusinessHourRow[]>([]);
  const [minCancelNoticeMin, setMinCancelNoticeMin] = useState(120);
  const [isEmergencyClosed, setIsEmergencyClosed] = useState(false);
  const [emergencyReason, setEmergencyReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/admin/settings");
        const data = await res.json();
        if (res.ok) {
          setHours(data.businessHours ?? []);
          setMinCancelNoticeMin(data.settings?.minCancelNoticeMin ?? 120);
          setIsEmergencyClosed(Boolean(data.settings?.isEmergencyClosed));
          setEmergencyReason(data.settings?.emergencyReason ?? "");
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const updateRow = (dayOfWeek: number, patch: Partial<BusinessHourRow>) => {
    setHours((prev) =>
      prev.map((row) => (row.dayOfWeek === dayOfWeek ? { ...row, ...patch } : row))
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          minCancelNoticeMin,
          isEmergencyClosed,
          emergencyReason: emergencyReason.trim() || null,
          businessHours: hours.map((h) => ({
            ...h,
            lunchStart: h.lunchStart || null,
            lunchEnd: h.lunchEnd || null,
          })),
        }),
      });
      if (res.ok) {
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 3500);
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#242428] bg-[#111113]/75 py-16 text-sm text-zinc-400">
        <Loader2 className="h-5 w-5 animate-spin text-white" />
        Carregando horários...
      </div>
    );
  }

  // Display Monday..Saturday then Sunday
  const orderedDays = [1, 2, 3, 4, 5, 6, 0]
    .map((dow) => hours.find((h) => h.dayOfWeek === dow))
    .filter((h): h is BusinessHourRow => Boolean(h));

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-500">
            Configurações
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">Horários e Regras</h1>
          <p className="text-xs text-zinc-400">
            Configure o expediente semanal (fuso Palmas/TO), intervalo de almoço e janela de cancelamento.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#FAFAFA] px-5 text-sm font-bold text-[#09090B] transition hover:bg-[#E4E4E7] disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Salvar Alterações
        </button>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/15 p-3.5 text-sm text-[#22C55E]">
          <CheckCircle2 className="h-4 w-4" />
          Configurações salvas com sucesso!
        </div>
      )}

      {/* Weekly Schedule */}
      <section className="rounded-2xl border border-[#242428] bg-[#111113]/75 p-5 space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-400">
          Expediente Semanal
        </h2>
        <div className="space-y-3">
          {orderedDays.map((row) => (
            <div
              key={row.dayOfWeek}
              className="rounded-xl border border-[#242428] bg-[#18181B] p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">{DAY_NAMES_PT[row.dayOfWeek]}</span>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={row.isOpen}
                    onChange={(e) => updateRow(row.dayOfWeek, { isOpen: e.target.checked })}
                    className="h-4 w-4 accent-[#22C55E]"
                  />
                  <span className={row.isOpen ? "text-[#22C55E]" : "text-zinc-500"}>
                    {row.isOpen ? "Aberto" : "Fechado"}
                  </span>
                </label>
              </div>

              {row.isOpen && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Abertura</label>
                    <input
                      type="time"
                      value={row.openTime}
                      onChange={(e) => updateRow(row.dayOfWeek, { openTime: e.target.value })}
                      className="w-full min-h-[42px] rounded-lg border border-[#242428] bg-[#111113] px-2.5 text-sm text-white tabular-nums focus:border-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Almoço Início (opc.)</label>
                    <input
                      type="time"
                      value={row.lunchStart ?? ""}
                      onChange={(e) =>
                        updateRow(row.dayOfWeek, { lunchStart: e.target.value || null })
                      }
                      className="w-full min-h-[42px] rounded-lg border border-[#242428] bg-[#111113] px-2.5 text-sm text-white tabular-nums focus:border-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Almoço Fim (opc.)</label>
                    <input
                      type="time"
                      value={row.lunchEnd ?? ""}
                      onChange={(e) =>
                        updateRow(row.dayOfWeek, { lunchEnd: e.target.value || null })
                      }
                      className="w-full min-h-[42px] rounded-lg border border-[#242428] bg-[#111113] px-2.5 text-sm text-white tabular-nums focus:border-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Fechamento</label>
                    <input
                      type="time"
                      value={row.closeTime}
                      onChange={(e) => updateRow(row.dayOfWeek, { closeTime: e.target.value })}
                      className="w-full min-h-[42px] rounded-lg border border-[#242428] bg-[#111113] px-2.5 text-sm text-white tabular-nums focus:border-white focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Policies & Emergency */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-[#242428] bg-[#111113]/75 p-5 space-y-3">
          <h2 className="text-base font-bold text-white">Política de Cancelamento Online</h2>
          <p className="text-xs text-zinc-400">
            Prazo mínimo de antecedência para o cliente cancelar pelo site. Abaixo disso, ele é
            orientado a avisar pelo WhatsApp.
          </p>
          <select
            value={minCancelNoticeMin}
            onChange={(e) => setMinCancelNoticeMin(Number(e.target.value))}
            className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-white focus:outline-none"
          >
            <option value={60}>1 hora antes (60 min)</option>
            <option value={120}>2 horas antes (120 min — Padrão)</option>
            <option value={180}>3 horas antes (180 min)</option>
            <option value={240}>4 horas antes (240 min)</option>
            <option value={360}>6 horas antes (360 min)</option>
          </select>
        </section>

        <section className="rounded-2xl border border-[#EF4444]/30 bg-[#111113] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <ShieldAlert className="h-4 w-4 text-[#EF4444]" />
              Fechamento por Imprevisto
            </h2>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold">
              <input
                type="checkbox"
                checked={isEmergencyClosed}
                onChange={(e) => setIsEmergencyClosed(e.target.checked)}
                className="h-4 w-4 accent-[#EF4444]"
              />
              <span className={isEmergencyClosed ? "text-[#EF4444]" : "text-zinc-400"}>
                {isEmergencyClosed ? "Fechado" : "Normal"}
              </span>
            </label>
          </div>
          <input
            type="text"
            value={emergencyReason}
            onChange={(e) => setEmergencyReason(e.target.value)}
            placeholder="Motivo opcional exibido no site..."
            className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
          />
        </section>
      </div>
    </form>
  );
}
