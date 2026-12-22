"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Pencil, Power, Clock, Loader2, X } from "lucide-react";
import {
  formatCurrencyBRL,
  formatDurationMin,
  parseCurrencyInputToCents,
} from "@/lib/format";

interface ServiceItem {
  id: string;
  name: string;
  priceCents: number;
  durationMin: number;
  isActive: boolean;
  sortOrder: number;
}

export function ServicesClient() {
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [priceStr, setPriceStr] = useState("");
  const [durationMin, setDurationMin] = useState("30");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadServices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/services");
      const data = await res.json();
      if (res.ok) setServices(data.services ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  const openCreate = () => {
    setEditingId(null);
    setName("");
    setPriceStr("");
    setDurationMin("30");
    setError(null);
    setShowModal(true);
  };

  const openEdit = (s: ServiceItem) => {
    setEditingId(s.id);
    setName(s.name);
    setPriceStr((s.priceCents / 100).toFixed(2).replace(".", ","));
    setDurationMin(String(s.durationMin));
    setError(null);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceCents = parseCurrencyInputToCents(priceStr);
    const dur = Number.parseInt(durationMin, 10);
    if (priceCents < 100) {
      setError("Informe um valor mínimo de R$ 1,00.");
      return;
    }
    if (Number.isNaN(dur) || dur < 15) {
      setError("A duração mínima é 15 minutos.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const url = editingId ? `/api/admin/services/${editingId}` : "/api/admin/services";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, priceCents, durationMin: dur }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Erro ao salvar serviço.");
        return;
      }
      setShowModal(false);
      loadServices();
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (s: ServiceItem) => {
    const res = await fetch(`/api/admin/services/${s.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !s.isActive }),
    });
    if (res.ok) loadServices();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f2b632]">
            Catálogo
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-white">Serviços</h1>
          <p className="text-xs text-zinc-300">
            Altere preços, durações ou pause serviços sem afetar o histórico financeiro passado.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="mk-btn-gold inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-5 text-xs font-bold uppercase tracking-wider"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Novo Serviço
        </button>
      </div>

      {loading ? (
        <div className="mk-card-glass flex items-center justify-center gap-2 rounded-2xl border py-16 text-sm text-zinc-300">
          <Loader2 className="h-5 w-5 animate-spin text-[#f2b632]" aria-hidden="true" />
          Carregando serviços...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {services.map((s) => (
            <div
              key={s.id}
              className={`mk-card-glass rounded-2xl border border-l-4 p-4 flex items-center justify-between gap-4 transition ${
                s.isActive
                  ? "border-l-[#f2b632] hover:border-[#f2b632]/70"
                  : "border-l-zinc-600 opacity-60"
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-bold text-white">{s.name}</h2>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      s.isActive
                        ? "bg-[#22C55E]/15 text-[#22C55E]"
                        : "bg-zinc-800 text-zinc-400"
                    }`}
                  >
                    {s.isActive ? "Ativo" : "Pausado"}
                  </span>
                </div>
                <p className="mt-1 flex items-center gap-2 text-xs text-zinc-300 tabular-nums">
                  <span className="font-bold text-[#f2b632] text-sm">
                    {formatCurrencyBRL(s.priceCents)}
                  </span>
                  <span className="text-zinc-500">·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                    {formatDurationMin(s.durationMin)}
                  </span>
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(s)}
                  title="Editar serviço"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#242428] bg-[#18181B] text-zinc-300 transition hover:border-[#3A3A42] hover:text-white"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleActive(s)}
                  title={s.isActive ? "Pausar serviço" : "Ativar serviço"}
                  className={`flex h-11 w-11 items-center justify-center rounded-xl border transition ${
                    s.isActive
                      ? "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444] hover:bg-[#EF4444]/20"
                      : "border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E] hover:bg-[#22C55E]/20"
                  }`}
                >
                  <Power className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="mk-card-glass w-full max-w-md rounded-2xl border p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                {editingId ? "Editar Serviço" : "Novo Serviço"}
              </h2>
              <button
                type="button"
                aria-label="Fechar modal"
                onClick={() => setShowModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {error && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200">
                {error}
              </div>
            )}
            <form onSubmit={handleSave} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Nome do Serviço
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Corte Degradê"
                  className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Valor (R$)
                  </label>
                  <input
                    type="text"
                    required
                    value={priceStr}
                    onChange={(e) => setPriceStr(e.target.value)}
                    placeholder="40,00"
                    className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white tabular-nums placeholder:text-zinc-500 focus:border-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Duração (min)
                  </label>
                  <select
                    value={durationMin}
                    onChange={(e) => setDurationMin(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-white focus:outline-none"
                  >
                    {[15, 30, 45, 60, 75, 90, 120].map((m) => (
                      <option key={m} value={m}>
                        {formatDurationMin(m)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="mk-btn-gold w-full min-h-[46px] rounded-full text-xs font-bold uppercase tracking-wider disabled:opacity-50"
              >
                {saving ? "Salvando..." : "Salvar Serviço"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
