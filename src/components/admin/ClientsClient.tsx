"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Users,
  Award,
  Clock,
  AlertTriangle,
  Search,
  MessageCircle,
  Scissors,
  Gift,
  X,
  Check,
  Loader2,
  Calendar,
  Pencil,
  Save,
} from "lucide-react";
import { formatBrPhone } from "@/domain/phone";
import {
  formatCurrencyBRL,
  formatShopDateBR,
  buildWhatsAppUrl,
  parseCurrencyInputToCents,
} from "@/lib/format";

interface ClientRecord {
  phone: string;
  name: string;
  email: string | null;
  isRegistered: boolean;
  loyaltyPoints: number;
  completedVisits: number;
  noShowCount: number;
  totalSpentCents: number;
  lastVisitAt: string | null;
  daysSinceLastVisit: number | null;
  notes: string;
  nextAppointmentAt: string | null;
}

interface LoyaltyReward {
  id: string;
  name: string;
  description: string | null;
  pointsCost: number;
  discountCents: number;
  isActive: boolean;
  sortOrder: number;
}

interface RewardDraft {
  name: string;
  description: string;
  pointsCost: string;
  discountBrl: string;
  isActive: boolean;
}

type ClientFilter = "all" | "loyalty" | "inactive" | "noshow";

function formatCentsToBrlInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

export function ClientsClient() {
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [rewards, setRewards] = useState<LoyaltyReward[]>([]);
  const [currentRole, setCurrentRole] = useState<"ADMIN" | "BARBER" | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ClientFilter>("all");

  // Inline note editor state
  const [editingNotePhone, setEditingNotePhone] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);

  // Rewards modal state
  const [showRewardsModal, setShowRewardsModal] = useState(false);
  const [rewardDrafts, setRewardDrafts] = useState<Record<string, RewardDraft>>({});
  const [savingRewardId, setSavingRewardId] = useState<string | null>(null);
  const [savedRewardId, setSavedRewardId] = useState<string | null>(null);
  const [rewardError, setRewardError] = useState<string | null>(null);

  const loadClients = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/clients");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Erro ao carregar clientes.");
        return;
      }
      setClients(data.clients ?? []);
      setRewards(data.rewards ?? []);
      setCurrentRole(data.currentRole === "BARBER" ? "BARBER" : "ADMIN");
    } catch {
      setError("Erro de conexão ao carregar clientes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  const kpis = useMemo(() => {
    const total = clients.length;
    const registered = clients.filter((c) => c.isRegistered).length;
    const inactive = clients.filter(
      (c) => c.daysSinceLastVisit !== null && c.daysSinceLastVisit >= 30
    ).length;
    const withNoShow = clients.filter((c) => c.noShowCount > 0).length;
    return { total, registered, inactive, withNoShow };
  }, [clients]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    const qDigits = search.replace(/\D/g, "");

    return clients.filter((c) => {
      if (filter === "loyalty" && !c.isRegistered) return false;
      if (
        filter === "inactive" &&
        (c.daysSinceLastVisit === null || c.daysSinceLastVisit < 30)
      ) {
        return false;
      }
      if (filter === "noshow" && c.noShowCount <= 0) return false;

      if (!q) return true;
      const nameMatch = c.name.toLowerCase().includes(q);
      const phoneMatch =
        qDigits.length > 0 && c.phone.replace(/\D/g, "").includes(qDigits);
      const formattedMatch = formatBrPhone(c.phone).toLowerCase().includes(q);
      return nameMatch || phoneMatch || formattedMatch;
    });
  }, [clients, search, filter]);

  const handleOpenNoteEditor = (client: ClientRecord) => {
    setEditingNotePhone(client.phone);
    setNoteDraft(client.notes ?? "");
    setNoteError(null);
  };

  const handleSaveNote = async (phone: string) => {
    setNoteSaving(true);
    setNoteError(null);
    try {
      const res = await fetch(
        `/api/admin/clients/${encodeURIComponent(phone)}/note`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notes: noteDraft.trim() }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setNoteError(data.error ?? "Erro ao salvar ficha técnica.");
        return;
      }
      setClients((prev) =>
        prev.map((c) =>
          c.phone === phone ? { ...c, notes: noteDraft.trim() } : c
        )
      );
      setEditingNotePhone(null);
    } catch {
      setNoteError("Erro de conexão ao salvar ficha.");
    } finally {
      setNoteSaving(false);
    }
  };

  const handleOpenRewardsModal = () => {
    const drafts: Record<string, RewardDraft> = {};
    for (const r of rewards) {
      drafts[r.id] = {
        name: r.name,
        description: r.description ?? "",
        pointsCost: String(r.pointsCost),
        discountBrl: formatCentsToBrlInput(r.discountCents),
        isActive: r.isActive,
      };
    }
    setRewardDrafts(drafts);
    setRewardError(null);
    setSavedRewardId(null);
    setShowRewardsModal(true);
  };

  const updateRewardDraft = (id: string, patch: Partial<RewardDraft>) => {
    setRewardDrafts((prev) => ({
      ...prev,
      [id]: { ...prev[id], ...patch },
    }));
  };

  const handleSaveReward = async (id: string) => {
    const draft = rewardDrafts[id];
    if (!draft) return;

    const pointsCost = Number.parseInt(draft.pointsCost, 10);
    if (!Number.isFinite(pointsCost) || pointsCost <= 0) {
      setRewardError("A pontuação do prêmio deve ser um número inteiro positivo.");
      return;
    }

    const discountCents = parseCurrencyInputToCents(draft.discountBrl);
    if (discountCents <= 0) {
      setRewardError("Informe um valor de desconto válido maior que R$ 0,00.");
      return;
    }

    setSavingRewardId(id);
    setRewardError(null);
    try {
      const res = await fetch(`/api/admin/rewards/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: draft.name.trim(),
          description: draft.description.trim() || null,
          pointsCost,
          discountCents,
          isActive: draft.isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRewardError(data.error ?? "Erro ao atualizar prêmio.");
        return;
      }

      const updated: LoyaltyReward = data.reward ?? {
        id,
        name: draft.name.trim(),
        description: draft.description.trim() || null,
        pointsCost,
        discountCents,
        isActive: draft.isActive,
        sortOrder: rewards.find((r) => r.id === id)?.sortOrder ?? 0,
      };

      setRewards((prev) =>
        prev.map((r) => (r.id === id ? { ...r, ...updated } : r))
      );
      setSavedRewardId(id);
      setTimeout(() => {
        setSavedRewardId((curr) => (curr === id ? null : curr));
      }, 2000);
    } catch {
      setRewardError("Erro de conexão ao salvar prêmio.");
    } finally {
      setSavingRewardId(null);
    }
  };

  const buildClientWhatsAppHref = (client: ClientRecord) => {
    const isInactive =
      client.daysSinceLastVisit !== null && client.daysSinceLastVisit >= 30;
    const message = isInactive
      ? `Fala ${client.name}! Já faz ${client.daysSinceLastVisit} dias desde o seu último corte na MK duCorte. Bora dar aquele talento essa semana?`
      : `Fala ${client.name}! Aqui é da Barbearia MK duCorte. Tudo certo por aí?`;
    return buildWhatsAppUrl(client.phone, message);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f2b632]">
            Relacionamento
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Clientes &amp; Fidelidade
          </h1>
          <p className="text-xs text-zinc-300">
            Histórico de visitas, ficha técnica de corte, clientes sumidos e prêmios do clube.
          </p>
        </div>

        {currentRole === "ADMIN" && (
          <button
            type="button"
            onClick={handleOpenRewardsModal}
            className="mk-btn-gold inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-5 text-xs font-bold uppercase tracking-wider"
          >
            <Gift className="h-4 w-4" aria-hidden="true" />
            Configurar Prêmios
          </button>
        )}
      </div>

      {/* 4 Compact KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="mk-card-glass rounded-2xl border p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Total de Clientes
            </span>
            <Users className="h-4 w-4 text-[#f2b632]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-white tabular-nums">
            {kpis.total}
          </p>
        </div>

        <div className="mk-card-glass rounded-2xl border p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Com Conta Fidelidade
            </span>
            <Award className="h-4 w-4 text-[#f2b632]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#f2b632] tabular-nums">
            {kpis.registered}
          </p>
        </div>

        <div className="mk-card-glass rounded-2xl border p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Sumidos (+30 dias)
            </span>
            <Clock className="h-4 w-4 text-amber-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-amber-300 tabular-nums">
            {kpis.inactive}
          </p>
        </div>

        <div className="mk-card-glass rounded-2xl border p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Com Faltas (No-Show)
            </span>
            <AlertTriangle className="h-4 w-4 text-orange-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-orange-300 tabular-nums">
            {kpis.withNoShow}
          </p>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="mk-card-glass flex flex-col gap-3 rounded-2xl border p-4 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome ou WhatsApp..."
            className="w-full min-h-[42px] rounded-xl border border-[#242428] bg-[#18181B] pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-[#f2b632] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: "Todos" },
              { id: "loyalty", label: "Fidelidade" },
              { id: "inactive", label: "Sumidos (+30d)" },
              { id: "noshow", label: "Com faltas" },
            ] as const
          ).map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`min-h-[38px] rounded-full px-3.5 text-xs font-bold transition ${
                  active
                    ? "bg-[#f2b632] text-black shadow-[0_0_14px_rgba(242,182,50,0.3)]"
                    : "border border-white/15 bg-black/70 text-zinc-300 hover:border-[#f2b632]/50 hover:text-white"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-sm text-red-200">
          {error}
        </div>
      )}

      {/* Client List */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#242428] bg-[#111113]/75 py-16 text-sm text-zinc-400">
          <Loader2 className="h-5 w-5 animate-spin text-[#f2b632]" />
          Carregando base de clientes...
        </div>
      ) : filteredClients.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#242428] bg-[#111113]/60 p-12 text-center space-y-1">
          <p className="font-semibold text-zinc-200">Nenhum cliente encontrado</p>
          <p className="text-xs text-zinc-500">
            Ajuste a busca ou os filtros acima para visualizar outros clientes.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredClients.map((client) => {
            const isInactive =
              client.daysSinceLastVisit !== null &&
              client.daysSinceLastVisit >= 30;
            const isEditingNote = editingNotePhone === client.phone;

            return (
              <article
                key={client.phone}
                className="mk-card-glass flex flex-col justify-between gap-4 rounded-2xl border p-4 sm:p-5 transition hover:border-[#f2b632]/50"
              >
                {/* Top: Identity & Badges */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-bold text-white">
                        {client.name}
                      </h2>
                      <p className="text-xs text-zinc-300 tabular-nums">
                        {formatBrPhone(client.phone)}
                        {client.email ? (
                          <span className="text-zinc-500"> · {client.email}</span>
                        ) : null}
                      </p>
                    </div>

                    <a
                      href={buildClientWhatsAppHref(client)}
                      target="_blank"
                      rel="noreferrer"
                      className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                        isInactive
                          ? "border-[#22C55E]/50 bg-[#22C55E]/15 text-[#22C55E] hover:bg-[#22C55E]/25"
                          : "border-[#242428] bg-[#18181B] text-zinc-200 hover:border-[#22C55E]/50 hover:text-[#22C55E]"
                      }`}
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      {isInactive ? "Reativar no WhatsApp" : "WhatsApp"}
                    </a>
                  </div>

                  {/* Status / Loyalty Badges */}
                  <div className="flex flex-wrap gap-1.5">
                    {client.isRegistered && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#f2b632]/40 bg-[#f2b632]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#f2b632] tabular-nums">
                        <Award className="h-3 w-3" aria-hidden="true" />
                        Fidelidade · {client.loyaltyPoints} pts
                      </span>
                    )}
                    {client.noShowCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/40 bg-orange-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-orange-300 tabular-nums">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        {client.noShowCount}{" "}
                        {client.noShowCount === 1 ? "falta" : "faltas"}
                      </span>
                    )}
                    {isInactive && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300 tabular-nums">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        Sumido há {client.daysSinceLastVisit}d
                      </span>
                    )}
                    {client.nextAppointmentAt && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#22C55E]/30 bg-[#22C55E]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#22C55E] tabular-nums">
                        <Calendar className="h-3 w-3" aria-hidden="true" />
                        Próximo: {formatShopDateBR(client.nextAppointmentAt)}
                      </span>
                    )}
                  </div>

                  {/* Metrics Row */}
                  <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#242428] bg-[#18181B]/90 p-3 tabular-nums">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        Visitas
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-white">
                        {client.completedVisits}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        Total gasto
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-[#f2b632]">
                        {formatCurrencyBRL(client.totalSpentCents)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        Última visita
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-zinc-200">
                        {client.lastVisitAt
                          ? formatShopDateBR(client.lastVisitAt)
                          : "—"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Ficha Técnica do Corte (Nota do Barbeiro) */}
                <div className="rounded-xl border border-[#242428] bg-[#111113]/90 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      <Scissors className="h-3.5 w-3.5 text-[#f2b632]" aria-hidden="true" />
                      Ficha Técnica do Corte
                    </span>
                    {!isEditingNote && (
                      <button
                        type="button"
                        onClick={() => handleOpenNoteEditor(client)}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 transition hover:border-[#f2b632]/50 hover:text-[#f2b632]"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                        Editar Ficha
                      </button>
                    )}
                  </div>

                  {isEditingNote ? (
                    <div className="space-y-2">
                      <textarea
                        rows={3}
                        maxLength={500}
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Ex: Degradê navalhado na 0, topo na tesoura, acabamento quadrado, barba desenhada..."
                        className="w-full rounded-xl border border-[#242428] bg-[#18181B] p-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-[#f2b632] focus:outline-none"
                      />
                      {noteError && (
                        <p className="text-xs text-[#EF4444]">{noteError}</p>
                      )}
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={noteSaving}
                          onClick={() => setEditingNotePhone(null)}
                          className="min-h-[34px] rounded-lg px-3 text-xs font-semibold text-zinc-400 hover:text-white"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={noteSaving}
                          onClick={() => handleSaveNote(client.phone)}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#f2b632] px-3.5 text-xs font-bold text-black transition hover:bg-[#f5c451] disabled:opacity-50"
                        >
                          <Save className="h-3.5 w-3.5" aria-hidden="true" />
                          {noteSaving ? "Salvando..." : "Salvar Ficha"}
                        </button>
                      </div>
                    </div>
                  ) : client.notes ? (
                    <p className="whitespace-pre-line text-xs leading-relaxed text-zinc-200">
                      {client.notes}
                    </p>
                  ) : (
                    <p className="text-xs italic text-zinc-500">
                      Nenhuma observação registrada. Clique em &ldquo;Editar Ficha&rdquo; para anotar o estilo de corte preferido.
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* MODAL: Configurar Prêmios de Fidelidade */}
      {currentRole === "ADMIN" && showRewardsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#242428] bg-[#111113] p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f2b632]">
                  Clube de Fidelidade
                </p>
                <h2 className="text-lg font-bold text-white">
                  Configurar Prêmios &amp; Pontuação
                </h2>
                <p className="text-xs text-zinc-400">
                  Ajuste quantos pontos cada recompensa exige, o valor de desconto aplicado no checkout e se está ativa.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRewardsModal(false)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:bg-[#18181B] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {rewardError && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200">
                {rewardError}
              </div>
            )}

            {rewards.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#242428] bg-[#18181B] p-8 text-center text-xs text-zinc-400">
                Nenhum prêmio cadastrado ainda.
              </div>
            ) : (
              <div className="space-y-3">
                {rewards.map((reward) => {
                  const draft = rewardDrafts[reward.id];
                  if (!draft) return null;
                  const isSaving = savingRewardId === reward.id;
                  const isSaved = savedRewardId === reward.id;

                  return (
                    <div
                      key={reward.id}
                      className="rounded-xl border border-[#242428] bg-[#18181B] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Gift className="h-4 w-4 text-[#f2b632]" aria-hidden="true" />
                          <span className="text-sm font-bold text-white">
                            {draft.name || reward.name}
                          </span>
                        </div>
                        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
                          <input
                            type="checkbox"
                            checked={draft.isActive}
                            onChange={(e) =>
                              updateRewardDraft(reward.id, {
                                isActive: e.target.checked,
                              })
                            }
                            className="h-4 w-4 accent-[#f2b632]"
                          />
                          <span
                            className={
                              draft.isActive ? "text-[#22C55E]" : "text-zinc-500"
                            }
                          >
                            {draft.isActive ? "Ativo" : "Inativo"}
                          </span>
                        </label>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                            Nome do Prêmio
                          </label>
                          <input
                            type="text"
                            value={draft.name}
                            onChange={(e) =>
                              updateRewardDraft(reward.id, {
                                name: e.target.value,
                              })
                            }
                            className="w-full min-h-[40px] rounded-xl border border-[#242428] bg-[#111113] px-3 text-sm text-white focus:border-[#f2b632] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                            Descrição (opcional)
                          </label>
                          <input
                            type="text"
                            value={draft.description}
                            onChange={(e) =>
                              updateRewardDraft(reward.id, {
                                description: e.target.value,
                              })
                            }
                            placeholder="Ex: Válido para barba completa"
                            className="w-full min-h-[40px] rounded-xl border border-[#242428] bg-[#111113] px-3 text-sm text-white placeholder:text-zinc-600 focus:border-[#f2b632] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:items-end">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                            Custo (Pontos)
                          </label>
                          <input
                            type="number"
                            min={1}
                            step={10}
                            value={draft.pointsCost}
                            onChange={(e) =>
                              updateRewardDraft(reward.id, {
                                pointsCost: e.target.value,
                              })
                            }
                            className="w-full min-h-[40px] rounded-xl border border-[#242428] bg-[#111113] px-3 text-sm text-white tabular-nums focus:border-[#f2b632] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                            Desconto (R$)
                          </label>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={draft.discountBrl}
                            onChange={(e) =>
                              updateRewardDraft(reward.id, {
                                discountBrl: e.target.value,
                              })
                            }
                            placeholder="35,00"
                            className="w-full min-h-[40px] rounded-xl border border-[#242428] bg-[#111113] px-3 text-sm text-white tabular-nums focus:border-[#f2b632] focus:outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleSaveReward(reward.id)}
                          className={`col-span-2 sm:col-span-1 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold transition disabled:opacity-50 ${
                            isSaved
                              ? "bg-[#22C55E] text-[#09090B]"
                              : "bg-[#f2b632] text-black hover:bg-[#f5c451]"
                          }`}
                        >
                          {isSaving ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Salvando...
                            </>
                          ) : isSaved ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Salvo!
                            </>
                          ) : (
                            "Salvar Alterações"
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setShowRewardsModal(false)}
                className="min-h-[40px] rounded-xl border border-[#242428] bg-[#18181B] px-5 text-xs font-semibold text-zinc-200 hover:border-white/30 hover:text-white"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
