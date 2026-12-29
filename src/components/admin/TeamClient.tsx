"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Plus,
  Pencil,
  Loader2,
  X,
  ShieldAlert,
  Mail,
  Percent,
  Scissors,
  Power,
  Crown,
  User,
  ArrowLeft,
} from "lucide-react";

type BarberRole = "ADMIN" | "BARBER";

interface BarberMember {
  id: string;
  name: string;
  email: string;
  role: BarberRole;
  commissionPct: number;
  productCommissionPct: number;
  avgRating?: number | null;
  reviewCount?: number;
  sortOrder: number;
  isActive: boolean;
  _count: {
    appointments: number;
  };
}

export function TeamClient() {
  const [barbers, setBarbers] = useState<BarberMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingBarber, setEditingBarber] = useState<BarberMember | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<BarberRole>("BARBER");
  const [commissionPct, setCommissionPct] = useState("50");
  const [productCommissionPct, setProductCommissionPct] = useState("50");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadBarbers = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setForbidden(false);
    try {
      const res = await fetch("/api/admin/barbers");
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setLoadError(data.error ?? "Erro ao carregar equipe.");
        return;
      }
      setBarbers(data.barbers ?? []);
    } catch {
      setLoadError("Erro de conexão ao carregar equipe.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBarbers();
  }, [loadBarbers]);

  const openCreateModal = () => {
    setEditingBarber(null);
    setName("");
    setEmail("");
    setPassword("");
    setRole("BARBER");
    setCommissionPct("50");
    setProductCommissionPct("50");
    setIsActive(true);
    setFormError(null);
    setShowModal(true);
  };

  const openEditModal = (barber: BarberMember) => {
    setEditingBarber(barber);
    setName(barber.name);
    setEmail(barber.email);
    setPassword("");
    setRole(barber.role);
    setCommissionPct(String(barber.commissionPct));
    setProductCommissionPct(String(barber.productCommissionPct ?? 50));
    setIsActive(barber.isActive);
    setFormError(null);
    setShowModal(true);
  };

  const handleToggleActive = async (barber: BarberMember) => {
    setTogglingId(barber.id);
    setActionError(null);
    try {
      const res = await fetch(`/api/admin/barbers/${barber.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !barber.isActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error ?? "Não foi possível alterar o status do barbeiro.");
        return;
      }
      loadBarbers();
    } catch {
      setActionError("Erro de conexão ao atualizar status.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPassword = password.trim();
    const parsedCommission = Number(commissionPct);
    const parsedProductCommission = Number(productCommissionPct);

    if (trimmedName.length < 2) {
      setFormError("Informe o nome completo do barbeiro (mínimo 2 caracteres).");
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setFormError("Informe um e-mail de login válido.");
      return;
    }
    if (!editingBarber && trimmedPassword.length < 6) {
      setFormError("A senha inicial deve ter pelo menos 6 caracteres.");
      return;
    }
    if (editingBarber && trimmedPassword.length > 0 && trimmedPassword.length < 6) {
      setFormError("A nova senha deve ter pelo menos 6 caracteres.");
      return;
    }
    if (!Number.isFinite(parsedCommission) || parsedCommission < 0 || parsedCommission > 100) {
      setFormError("A comissão de serviços deve ser um número entre 0% e 100%.");
      return;
    }
    if (
      !Number.isFinite(parsedProductCommission) ||
      parsedProductCommission < 0 ||
      parsedProductCommission > 100
    ) {
      setFormError("A comissão de produtos deve ser um número entre 0% e 100%.");
      return;
    }

    setSaving(true);
    try {
      const url = editingBarber
        ? `/api/admin/barbers/${editingBarber.id}`
        : "/api/admin/barbers";
      const method = editingBarber ? "PATCH" : "POST";

      const payload: Record<string, unknown> = {
        name: trimmedName,
        email: trimmedEmail,
        role,
        commissionPct: Math.round(parsedCommission),
        productCommissionPct: Math.round(parsedProductCommission),
        isActive,
      };
      if (!editingBarber || trimmedPassword.length > 0) {
        payload.password = trimmedPassword;
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? "Erro ao salvar barbeiro.");
        return;
      }
      setShowModal(false);
      loadBarbers();
    } catch {
      setFormError("Erro de conexão ao salvar barbeiro.");
    } finally {
      setSaving(false);
    }
  };

  if (forbidden) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <div className="mk-card-glass rounded-2xl border border-[#EF4444]/30 p-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 className="text-xl font-bold text-white">
              Acesso restrito ao administrador (dono)
            </h1>
            <p className="text-xs text-zinc-400">
              Apenas o proprietário da barbearia pode cadastrar, editar ou pausar membros da equipe.
            </p>
          </div>
          <Link
            href="/admin/agenda"
            className="mk-btn-gold inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-5 text-xs font-bold uppercase tracking-wider"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Voltar para a Agenda
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f2b632]">
            Gestão de Equipe
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Equipe de Barbeiros
          </h1>
          <p className="text-xs text-zinc-300">
            Cadastre profissionais, defina percentuais de comissão, acessos e disponibilidade na agenda.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="mk-btn-gold inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-5 text-xs font-bold uppercase tracking-wider"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Novo Barbeiro
        </button>
      </div>

      {actionError && (
        <div className="rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3.5 text-xs text-red-200">
          {actionError}
        </div>
      )}

      {loading ? (
        <div className="mk-card-glass flex items-center justify-center gap-2 rounded-2xl border py-20 text-sm text-zinc-300">
          <Loader2 className="h-5 w-5 animate-spin text-[#f2b632]" aria-hidden="true" />
          Carregando equipe...
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-6 text-center text-sm text-red-200">
          {loadError}
        </div>
      ) : barbers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#242428] bg-[#111113]/60 p-12 text-center space-y-2">
          <p className="font-semibold text-zinc-200">Nenhum barbeiro cadastrado</p>
          <p className="text-xs text-zinc-500">
            Clique em &ldquo;Novo Barbeiro&rdquo; para adicionar profissionais à equipe.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {barbers.map((barber) => {
            const isAdmin = barber.role === "ADMIN";
            const isToggling = togglingId === barber.id;
            return (
              <article
                key={barber.id}
                className={`mk-card-glass rounded-2xl border p-5 space-y-4 transition ${
                  barber.isActive
                    ? "border-white/10 hover:border-[#f2b632]/50"
                    : "border-white/10 opacity-75"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-white truncate">
                        {barber.name}
                      </h2>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          isAdmin
                            ? "border-[#f2b632]/40 bg-[#f2b632]/15 text-[#f2b632]"
                            : "border-white/15 bg-white/10 text-zinc-200"
                        }`}
                      >
                        {isAdmin ? (
                          <Crown className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <User className="h-3 w-3" aria-hidden="true" />
                        )}
                        {isAdmin ? "Dono (Admin)" : "Barbeiro"}
                      </span>
                    </div>
                    <p className="flex items-center gap-1.5 text-xs text-zinc-400 truncate">
                      <Mail className="h-3.5 w-3.5 shrink-0 text-zinc-500" aria-hidden="true" />
                      <span className="truncate">{barber.email}</span>
                    </p>
                    <div className="pt-0.5">
                      {barber.reviewCount && barber.reviewCount > 0 && barber.avgRating != null ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#f2b632]/40 bg-[#f2b632]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#f2b632] tabular-nums">
                          ★ {barber.avgRating.toFixed(1)} ({barber.reviewCount} aval.)
                        </span>
                      ) : (
                        <span className="text-[11px] text-zinc-500">Sem avaliações ainda</span>
                      )}
                    </div>
                  </div>

                  <span
                    className={`shrink-0 inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      barber.isActive
                        ? "border-[#22C55E]/30 bg-[#22C55E]/15 text-[#22C55E]"
                        : "border-[#F59E0B]/30 bg-[#F59E0B]/15 text-[#F59E0B]"
                    }`}
                  >
                    {barber.isActive ? "Ativo" : "Pausado"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-[#242428] bg-[#18181B]/80 px-3.5 py-2.5">
                    <p className="flex items-center gap-1 text-[11px] text-zinc-400">
                      <Percent className="h-3 w-3 text-[#f2b632]" aria-hidden="true" />
                      Comissão
                    </p>
                    <p className="mt-0.5 text-sm font-extrabold text-[#f2b632] tabular-nums">
                      {barber.commissionPct}% serv. · {barber.productCommissionPct ?? 50}% prod.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#242428] bg-[#18181B]/80 px-3.5 py-2.5">
                    <p className="flex items-center gap-1 text-[11px] text-zinc-400">
                      <Scissors className="h-3 w-3 text-zinc-400" aria-hidden="true" />
                      Atendimentos
                    </p>
                    <p className="mt-0.5 text-base font-extrabold text-white tabular-nums">
                      {barber._count?.appointments ?? 0}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 border-t border-[#242428] pt-3">
                  <button
                    type="button"
                    onClick={() => openEditModal(barber)}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#18181B] px-3 text-xs font-semibold text-zinc-200 transition hover:border-[#f2b632]/60 hover:text-[#f2b632]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Editar
                  </button>
                  <button
                    type="button"
                    disabled={isToggling}
                    onClick={() => handleToggleActive(barber)}
                    className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition disabled:opacity-50 ${
                      barber.isActive
                        ? "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B] hover:bg-[#F59E0B]/20"
                        : "border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E] hover:bg-[#22C55E]/20"
                    }`}
                  >
                    {isToggling ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Power className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {barber.isActive ? "Pausar" : "Ativar"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal: Criar / Editar Barbeiro */}
      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-[#242428] bg-[#111113] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                {editingBarber ? "Editar Barbeiro" : "Novo Barbeiro"}
              </h2>
              <button
                type="button"
                aria-label="Fechar modal"
                onClick={() => setShowModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-[#18181B] hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {formError && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Nome
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Lucas Silva"
                  className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#f2b632] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  E-mail de login
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="barbeiro@mkducorte.com"
                  className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#f2b632] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  {editingBarber ? "Nova Senha (opcional)" : "Senha de acesso"}
                </label>
                <input
                  type="password"
                  required={!editingBarber}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    editingBarber
                      ? "Deixe em branco para manter"
                      : "Mínimo 6 caracteres"
                  }
                  className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#f2b632] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Perfil
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as BarberRole)}
                  className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-[#f2b632] focus:outline-none"
                >
                  <option value="BARBER">Barbeiro</option>
                  <option value="ADMIN">Dono (Admin)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Comissão Serviços (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    required
                    value={commissionPct}
                    onChange={(e) => setCommissionPct(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white tabular-nums focus:border-[#f2b632] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Comissão Produtos (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    required
                    value={productCommissionPct}
                    onChange={(e) => setProductCommissionPct(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white tabular-nums focus:border-[#f2b632] focus:outline-none"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#242428] bg-[#18181B] p-3 text-xs text-zinc-200">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="accent-[#f2b632]"
                />
                Profissional ativo (disponível para receber agendamentos)
              </label>

              <button
                type="submit"
                disabled={saving}
                className="mk-btn-gold w-full min-h-[46px] rounded-full text-xs font-bold uppercase tracking-wider disabled:opacity-50"
              >
                {saving
                  ? "Salvando..."
                  : editingBarber
                    ? "Salvar Alterações"
                    : "Cadastrar Barbeiro"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
