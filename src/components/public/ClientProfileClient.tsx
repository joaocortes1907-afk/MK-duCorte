"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Phone,
  Mail,
  Award,
  Pencil,
  Lock,
  LogOut,
  Trash2,
  Loader2,
  X,
  CheckCircle2,
  CalendarCheck,
  UserPlus,
  LogIn,
  Gift,
  Sparkles,
} from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { formatBrPhone, maskBrPhoneInput } from "@/domain/phone";
import { formatCurrencyBRL, formatShopDateBR } from "@/lib/format";
import { clearStoredBookings } from "@/lib/client-storage";

interface LoyaltyRewardItem {
  id: string;
  name: string;
  description: string | null;
  pointsCost: number;
  discountCents: number;
}

interface LoyaltyTx {
  id: string;
  points: number;
  description: string;
  createdAt: string;
}

interface ClientProfileData {
  id: string;
  name: string;
  phone: string;
  email: string;
  loyaltyPoints: number;
  loyaltyTransactions: LoyaltyTx[];
}

export function ClientProfileClient() {
  const [loading, setLoading] = useState(true);
  const [client, setClient] = useState<ClientProfileData | null>(null);
  const [rewards, setRewards] = useState<LoyaltyRewardItem[]>([]);

  // Auth tabs
  const [authTab, setAuthTab] = useState<"login" | "register">("login");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [regName, setRegName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Modals
  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/client/me");
      if (res.ok) {
        const data = await res.json();
        setClient(data.client ?? null);
        setRewards(Array.isArray(data.rewards) ? data.rewards : []);
      } else {
        setClient(null);
        setRewards([]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthSubmitting(true);
    setAuthError(null);
    try {
      const res = await fetch("/api/client/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error ?? "Erro ao entrar.");
        return;
      }
      await loadProfile();
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthSubmitting(true);
    setAuthError(null);
    try {
      const res = await fetch("/api/client/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: regName,
          phone: regPhone,
          email: regEmail,
          password: regPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error ?? "Erro ao criar conta.");
        return;
      }
      await loadProfile();
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/client/logout", { method: "POST" });
    clearStoredBookings();
    setClient(null);
    setRewards([]);
  };

  const openEdit = () => {
    if (!client) return;
    setEditName(client.name);
    setEditPhone(formatBrPhone(client.phone));
    setEditEmail(client.email);
    setEditError(null);
    setShowEditModal(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditSaving(true);
    setEditError(null);
    try {
      const res = await fetch("/api/client/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editName, phone: editPhone, email: editEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEditError(data.error ?? "Erro ao atualizar perfil.");
        return;
      }
      setShowEditModal(false);
      setFeedback("Perfil atualizado com sucesso.");
      await loadProfile();
    } finally {
      setEditSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordSaving(true);
    setPasswordError(null);
    try {
      const res = await fetch("/api/client/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPasswordError(data.error ?? "Erro ao alterar senha.");
        return;
      }
      setShowPasswordModal(false);
      setCurrentPassword("");
      setNewPassword("");
      setFeedback("Senha alterada com sucesso.");
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    const ok = window.confirm(
      "Tem certeza que deseja excluir sua conta? Seus pontos de fidelidade acumulados serão perdidos."
    );
    if (!ok) return;
    const res = await fetch("/api/client/account", { method: "DELETE" });
    if (res.ok) {
      clearStoredBookings();
      setClient(null);
      setRewards([]);
    }
  };

  const sortedRewards = [...rewards].sort((a, b) => a.pointsCost - b.pointsCost);
  const nextReward = client
    ? sortedRewards.find((reward) => client.loyaltyPoints < reward.pointsCost) ?? null
    : null;

  let loyaltyProgressPct = 0;
  let loyaltyProgressLabel = "Progresso do ciclo atual";

  if (client) {
    if (nextReward) {
      loyaltyProgressPct =
        nextReward.pointsCost > 0
          ? Math.min(100, Math.round((client.loyaltyPoints / nextReward.pointsCost) * 100))
          : 100;
      loyaltyProgressLabel = `Faltam ${nextReward.pointsCost - client.loyaltyPoints} pts para ${nextReward.name} (${nextReward.pointsCost} pts)`;
    } else if (sortedRewards.length > 0) {
      loyaltyProgressPct = 100;
      loyaltyProgressLabel = "Prêmio disponível! Peça o resgate no seu próximo atendimento.";
    } else {
      const loyaltyCycleGoal = 100;
      const loyaltyRemainder = client.loyaltyPoints % loyaltyCycleGoal;
      loyaltyProgressPct =
        client.loyaltyPoints > 0 && loyaltyRemainder === 0
          ? 100
          : Math.min(100, Math.round((loyaltyRemainder / loyaltyCycleGoal) * 100));
    }
  }

  return (
    <div className="mk-app relative z-10 min-h-screen bg-transparent pb-16">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-black/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-3 py-3 sm:px-4 sm:py-3.5">
          <Link href="/" className="shrink-0">
            <BrandMark size="sm" subtitle="Minha Conta" />
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/meus-agendamentos"
              className="mk-pill-nav inline-flex min-h-[42px] items-center gap-1.5 px-3.5 text-xs font-semibold uppercase tracking-wider"
            >
              <CalendarCheck className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Agendamentos</span>
            </Link>
            <Link
              href="/"
              className="mk-pill-nav inline-flex min-h-[42px] items-center gap-1.5 px-3.5 text-xs font-semibold uppercase tracking-wider"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Agendar
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-2xl px-4 pt-6 space-y-6">
        {loading ? (
          <div className="mk-card-glass flex items-center justify-center gap-2 rounded-2xl border py-16 text-sm text-zinc-300">
            <Loader2 className="h-5 w-5 animate-spin text-[#f2b632]" aria-hidden="true" />
            Carregando...
          </div>
        ) : !client ? (
          /* LOGIN / REGISTER CARD */
          <section className="mk-card-glass mk-card-beam rounded-2xl border p-6 space-y-5">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f2b632]">
                Programa de Fidelidade
              </p>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                Clube <span className="mk-gold-text">MK duCorte</span>
              </h1>
              <p className="text-xs text-zinc-300">
                Crie sua conta ou entre para acumular pontos a cada atendimento concluído (1 ponto por
                R$ 1,00).
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-full border border-white/15 bg-black/70 p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthTab("login");
                  setAuthError(null);
                }}
                className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-full text-xs font-bold uppercase tracking-wider transition ${
                  authTab === "login"
                    ? "bg-[#f2b632] text-black shadow-[0_0_16px_rgba(242,182,50,0.3)]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                Entrar
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab("register");
                  setAuthError(null);
                }}
                className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-full text-xs font-bold uppercase tracking-wider transition ${
                  authTab === "register"
                    ? "bg-[#f2b632] text-black shadow-[0_0_16px_rgba(242,182,50,0.3)]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                Criar Conta
              </button>
            </div>

            {authError && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200">
                {authError}
              </div>
            )}

            {authTab === "login" ? (
              <form onSubmit={handleLogin} className="space-y-3.5">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    E-mail ou Celular
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="seu@email.com ou (63) 98428-5282"
                    className="w-full min-h-[46px] rounded-xl border border-[#242428] bg-[#18181B] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Senha
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[46px] rounded-xl border border-[#242428] bg-[#18181B] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="mk-btn-gold w-full min-h-[48px] rounded-full text-xs font-bold uppercase tracking-wider disabled:opacity-50"
                >
                  {authSubmitting ? "Entrando..." : "Entrar na Minha Conta"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Nome Completo
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Ex: João Cortes"
                    className="w-full min-h-[46px] rounded-xl border border-[#242428] bg-[#18181B] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Celular (WhatsApp)
                  </label>
                  <input
                    type="tel"
                    required
                    value={regPhone}
                    onChange={(e) => setRegPhone(maskBrPhoneInput(e.target.value))}
                    placeholder="(63) 98428-5282"
                    className="w-full min-h-[46px] rounded-xl border border-[#242428] bg-[#18181B] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    E-mail
                  </label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="seu@email.com"
                    className="w-full min-h-[46px] rounded-xl border border-[#242428] bg-[#18181B] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Senha (mín. 8 caracteres)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[46px] rounded-xl border border-[#242428] bg-[#18181B] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                  />
                </div>
                <p className="text-[11px] leading-relaxed text-zinc-400">
                  Ao criar sua conta, você concorda com nossa{" "}
                  <Link href="/privacidade" className="underline text-[#f2b632]">
                    Política de Privacidade (LGPD)
                  </Link>
                  .
                </p>
                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="mk-btn-gold w-full min-h-[48px] rounded-full text-xs font-bold uppercase tracking-wider disabled:opacity-50"
                >
                  {authSubmitting ? "Criando conta..." : "Criar Conta e Acumular Pontos"}
                </button>
              </form>
            )}
          </section>
        ) : (
          /* LOGGED-IN PROFILE */
          <div className="space-y-5">
            {feedback && (
              <div className="flex items-center gap-2 rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/15 p-3.5 text-sm text-[#22C55E]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {feedback}
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f2b632]">
                  Membro MK duCorte
                </p>
                <h1 className="text-3xl font-bold tracking-tight text-white">{client.name}</h1>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-white/15 bg-black/70 px-4 text-xs font-semibold text-zinc-300 transition hover:border-[#f2b632] hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sair
              </button>
            </div>

            {/* Editorial Loyalty Card */}
            <section className="mk-card-glass mk-card-beam rounded-2xl border border-[#f2b632]/35 p-5 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f2b632]">
                    Cartão Fidelidade
                  </p>
                  <div className="flex items-baseline gap-2 tabular-nums">
                    <span className="mk-gold-text text-5xl font-extrabold tracking-tight">
                      {client.loyaltyPoints}
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                      pontos
                    </span>
                  </div>
                </div>
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#f2b632]/40 bg-[#f2b632]/10 text-[#f2b632]">
                  <Award className="h-6 w-6" aria-hidden="true" />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-300 tabular-nums">
                  <span>{loyaltyProgressLabel}</span>
                  <span className="shrink-0 font-bold text-[#f2b632]">{loyaltyProgressPct}%</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/80 border border-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#d49217] via-[#f2b632] to-[#ffe799] transition-all duration-500"
                    style={{ width: `${loyaltyProgressPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-zinc-400">
                  Você ganha 1 ponto a cada R$ 1,00 em atendimentos concluídos.
                </p>
              </div>
            </section>

            {/* Prêmios para Resgate */}
            {rewards.length > 0 && (
              <section className="mk-card-glass rounded-2xl border p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Gift className="h-4 w-4 text-[#f2b632]" aria-hidden="true" />
                    <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-[#f2b632]">
                      Prêmios para Resgate
                    </h2>
                  </div>
                  <span className="text-[11px] font-medium text-zinc-400 tabular-nums">
                    Saldo: <strong className="text-white">{client.loyaltyPoints} pts</strong>
                  </span>
                </div>

                <div className="space-y-3">
                  {rewards.map((reward) => {
                    const isUnlocked = client.loyaltyPoints >= reward.pointsCost;
                    const progressPct =
                      reward.pointsCost > 0
                        ? Math.min(100, Math.round((client.loyaltyPoints / reward.pointsCost) * 100))
                        : 100;
                    const remainingPoints = Math.max(0, reward.pointsCost - client.loyaltyPoints);

                    return (
                      <div
                        key={reward.id}
                        className={`rounded-xl border p-4 space-y-3 transition ${
                          isUnlocked
                            ? "border-[#22C55E]/40 bg-[#22C55E]/[0.06]"
                            : "border-white/10 bg-black/50"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-bold text-white">{reward.name}</h3>
                              <span className="rounded-full border border-[#f2b632]/30 bg-[#f2b632]/10 px-2 py-0.5 text-[11px] font-semibold text-[#f2b632] tabular-nums">
                                {formatCurrencyBRL(reward.discountCents)}
                              </span>
                            </div>
                            {reward.description && (
                              <p className="text-xs text-zinc-400">{reward.description}</p>
                            )}
                          </div>
                          <span className="shrink-0 text-xs font-bold text-[#f2b632] tabular-nums">
                            {reward.pointsCost} pts
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          <div className="h-2 w-full overflow-hidden rounded-full border border-white/10 bg-black/80">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                isUnlocked
                                  ? "bg-gradient-to-r from-[#22C55E] to-[#86EFAC]"
                                  : "bg-gradient-to-r from-[#d49217] via-[#f2b632] to-[#ffe799]"
                              }`}
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>

                          {isUnlocked ? (
                            <div className="flex items-start gap-1.5 rounded-lg border border-[#22C55E]/35 bg-[#22C55E]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#86EFAC]">
                              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#f2b632]" aria-hidden="true" />
                              <span>
                                Disponível! Peça o resgate no fechamento do seu próximo atendimento.
                              </span>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between text-[11px] tabular-nums">
                              <span className="text-zinc-400">
                                Faltam <strong className="text-zinc-200">{remainingPoints}</strong> pontos
                              </span>
                              <span className="font-semibold text-[#f2b632]">{progressPct}%</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Suas Informações */}
            <section className="mk-card-glass rounded-2xl border p-5 space-y-4">
              <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-[#f2b632]">
                Suas informações
              </h2>

              <div className="space-y-3.5">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#f2b632]/30 bg-[#f2b632]/10 text-[#f2b632]">
                    <Phone className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs text-zinc-400">Celular</p>
                    <p className="text-sm font-semibold text-white tabular-nums">
                      {formatBrPhone(client.phone)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#f2b632]/30 bg-[#f2b632]/10 text-[#f2b632]">
                    <Mail className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs text-zinc-400">E-mail</p>
                    <p className="text-sm font-semibold text-white">{client.email}</p>
                  </div>
                </div>
              </div>
            </section>

            {/* Action Buttons */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={openEdit}
                className="mk-card-glass w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl border text-sm font-semibold text-white transition hover:border-[#f2b632] hover:text-[#f2b632]"
              >
                <Pencil className="h-4 w-4 text-[#f2b632]" aria-hidden="true" />
                Editar perfil
              </button>

              <button
                type="button"
                onClick={() => {
                  setPasswordError(null);
                  setShowPasswordModal(true);
                }}
                className="mk-card-glass w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl border text-sm font-semibold text-white transition hover:border-[#f2b632] hover:text-[#f2b632]"
              >
                <Lock className="h-4 w-4 text-[#f2b632]" aria-hidden="true" />
                Alterar senha
              </button>

              <button
                type="button"
                onClick={handleDeleteAccount}
                className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 backdrop-blur-md text-sm font-semibold text-[#EF4444] transition hover:bg-[#EF4444]/20"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Excluir conta
              </button>
            </div>

            {/* Loyalty History */}
            <section className="mk-card-glass rounded-2xl border p-5 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-[#f2b632]">
                Histórico de Pontos
              </h2>
              {client.loyaltyTransactions.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  Você ainda não possui movimentações de pontos. Ao concluir seu próximo atendimento,
                  seus pontos aparecerão aqui!
                </p>
              ) : (
                <div className="divide-y divide-[#242428]">
                  {client.loyaltyTransactions.map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between py-2.5 text-sm">
                      <div>
                        <p className="font-medium text-zinc-200">{tx.description}</p>
                        <p className="text-xs text-zinc-500 tabular-nums">
                          {formatShopDateBR(tx.createdAt)}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                          tx.points >= 0
                            ? "border-[#22C55E]/30 bg-[#22C55E]/15 text-[#22C55E]"
                            : "border-[#F59E0B]/35 bg-[#F59E0B]/15 text-[#F59E0B]"
                        }`}
                      >
                        {tx.points >= 0 ? `+${tx.points}` : tx.points} pts
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Modal: Editar Perfil */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#242428] bg-[#111113] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Editar Perfil</h2>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-[#18181B] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {editError && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200">
                {editError}
              </div>
            )}
            <form onSubmit={handleSaveProfile} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Nome
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Celular
                </label>
                <input
                  type="tel"
                  required
                  value={editPhone}
                  onChange={(e) => setEditPhone(maskBrPhoneInput(e.target.value))}
                  className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  E-mail
                </label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={editSaving}
                className="mk-btn-gold w-full min-h-[46px] rounded-full text-xs font-bold uppercase tracking-wider disabled:opacity-50"
              >
                {editSaving ? "Salvando..." : "Salvar Alterações"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Alterar Senha */}
      {showPasswordModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="mk-card-glass w-full max-w-md rounded-2xl border p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Alterar Senha</h2>
              <button
                type="button"
                aria-label="Fechar modal"
                onClick={() => setShowPasswordModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {passwordError && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200">
                {passwordError}
              </div>
            )}
            <form onSubmit={handleChangePassword} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Senha Atual
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Nova Senha (mín. 8 caracteres)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={passwordSaving}
                className="mk-btn-gold w-full min-h-[46px] rounded-full text-xs font-bold uppercase tracking-wider disabled:opacity-50"
              >
                {passwordSaving ? "Alterando..." : "Confirmar Nova Senha"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
