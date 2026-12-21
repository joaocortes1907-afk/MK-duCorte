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
} from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { formatBrPhone, maskBrPhoneInput } from "@/domain/phone";
import { formatShopDateBR } from "@/lib/format";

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
      } else {
        setClient(null);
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
    setClient(null);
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
      setClient(null);
    }
  };

  const loyaltyCycleGoal = 100;
  const loyaltyRemainder = client ? client.loyaltyPoints % loyaltyCycleGoal : 0;
  const loyaltyProgressPct =
    client && client.loyaltyPoints > 0 && loyaltyRemainder === 0
      ? 100
      : Math.min(100, Math.round((loyaltyRemainder / loyaltyCycleGoal) * 100));

  return (
    <div className="relative min-h-screen bg-[#070708] pb-16">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center overflow-hidden"
      >
        <img
          src="/logo-mk.jpg"
          alt=""
          className="h-[340px] w-[340px] select-none object-contain opacity-[0.07] mix-blend-lighten blur-[0.4px] sm:h-[460px] sm:w-[460px]"
        />
      </div>
      <header className="sticky top-0 z-30 border-b border-[#242428] bg-[#070708]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-3 py-3 sm:px-4 sm:py-3.5">
          <Link href="/" className="shrink-0">
            <BrandMark size="sm" subtitle="Minha Conta" />
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/meus-agendamentos"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#242428] bg-[#111113] px-3 text-xs font-semibold text-zinc-200 transition hover:border-[#3A3A42] hover:text-white"
            >
              <CalendarCheck className="h-4 w-4 text-zinc-300" />
              <span className="hidden sm:inline">Agendamentos</span>
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#242428] bg-[#111113] px-3 text-xs font-semibold text-zinc-200 transition hover:border-[#3A3A42] hover:text-white"
            >
              <ArrowLeft className="h-4 w-4 text-zinc-300" />
              Agendar
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-2xl px-4 pt-6 space-y-6">
        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#242428] bg-[#111113]/75 py-16 text-sm text-zinc-400">
            <Loader2 className="h-5 w-5 animate-spin text-white" />
            Carregando...
          </div>
        ) : !client ? (
          /* LOGIN / REGISTER CARD */
          <section className="rounded-2xl border border-[#242428] bg-[#111113]/75 p-6 space-y-5">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-500">
                Programa de Fidelidade
              </p>
              <h1 className="text-xl font-extrabold tracking-tight text-white">
                Clube MK duCorte
              </h1>
              <p className="text-xs text-zinc-400">
                Crie sua conta ou entre para acumular pontos a cada atendimento concluído (1 ponto por
                R$ 1,00).
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#242428] bg-[#18181B] p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthTab("login");
                  setAuthError(null);
                }}
                className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition ${
                  authTab === "login"
                    ? "bg-[#FAFAFA] text-[#09090B]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                Entrar
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab("register");
                  setAuthError(null);
                }}
                className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition ${
                  authTab === "register"
                    ? "bg-[#FAFAFA] text-[#09090B]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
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
                  className="w-full min-h-[48px] rounded-xl bg-[#FAFAFA] text-sm font-bold text-[#09090B] transition hover:bg-[#E4E4E7] disabled:opacity-50"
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
                    Senha (mín. 6 caracteres)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[46px] rounded-xl border border-[#242428] bg-[#18181B] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full min-h-[48px] rounded-xl bg-[#FAFAFA] text-sm font-bold text-[#09090B] transition hover:bg-[#E4E4E7] disabled:opacity-50"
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
                <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-500">
                  Membro MK duCorte
                </p>
                <h1 className="text-2xl font-extrabold tracking-tight text-white">{client.name}</h1>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#242428] bg-[#111113] px-3.5 text-xs font-semibold text-zinc-400 transition hover:border-[#3A3A42] hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sair
              </button>
            </div>

            {/* Editorial Loyalty Card */}
            <section className="rounded-2xl border border-[#3A3A42] bg-[#111113] p-5 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-400">
                    Cartão Fidelidade
                  </p>
                  <div className="flex items-baseline gap-2 tabular-nums">
                    <span className="text-4xl font-black tracking-tight text-white">
                      {client.loyaltyPoints}
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                      pontos
                    </span>
                  </div>
                </div>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#242428] bg-[#18181B] text-white">
                  <Award className="h-5 w-5" />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-zinc-400 tabular-nums">
                  <span>Progresso do ciclo atual</span>
                  <span className="font-semibold text-zinc-200">{loyaltyProgressPct}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#18181B]">
                  <div
                    className="h-full rounded-full bg-[#FAFAFA] transition-all"
                    style={{ width: `${loyaltyProgressPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-zinc-500">
                  Você ganha 1 ponto a cada R$ 1,00 em atendimentos concluídos.
                </p>
              </div>
            </section>

            {/* Suas Informações */}
            <section className="rounded-2xl border border-[#242428] bg-[#111113] p-5 space-y-4">
              <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-400">
                Suas informações
              </h2>

              <div className="space-y-3.5">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#242428] bg-[#18181B] text-zinc-300">
                    <Phone className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs text-zinc-400">Celular</p>
                    <p className="text-sm font-semibold text-white tabular-nums">
                      {formatBrPhone(client.phone)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#242428] bg-[#18181B] text-zinc-300">
                    <Mail className="h-4 w-4" />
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
                className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl border border-[#242428] bg-[#111113] text-sm font-semibold text-white transition hover:border-[#3A3A42] hover:bg-[#18181B]"
              >
                <Pencil className="h-4 w-4 text-zinc-300" />
                Editar perfil
              </button>

              <button
                type="button"
                onClick={() => {
                  setPasswordError(null);
                  setShowPasswordModal(true);
                }}
                className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl border border-[#242428] bg-[#111113] text-sm font-semibold text-white transition hover:border-[#3A3A42] hover:bg-[#18181B]"
              >
                <Lock className="h-4 w-4 text-zinc-300" />
                Alterar senha
              </button>

              <button
                type="button"
                onClick={handleDeleteAccount}
                className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 text-sm font-semibold text-[#EF4444] transition hover:bg-[#EF4444]/20"
              >
                <Trash2 className="h-4 w-4" />
                Excluir conta
              </button>
            </div>

            {/* Loyalty History */}
            <section className="rounded-2xl border border-[#242428] bg-[#111113] p-5 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-400">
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
                        className={`font-bold tabular-nums ${
                          tx.points >= 0 ? "text-[#22C55E]" : "text-[#EF4444]"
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
                className="w-full min-h-[46px] rounded-xl bg-[#FAFAFA] text-sm font-bold text-[#09090B] transition hover:bg-[#E4E4E7] disabled:opacity-50"
              >
                {editSaving ? "Salvando..." : "Salvar Alterações"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Alterar Senha */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#242428] bg-[#111113] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Alterar Senha</h2>
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-[#18181B] hover:text-white"
              >
                <X className="h-5 w-5" />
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
                  Nova Senha (mín. 6 caracteres)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={passwordSaving}
                className="w-full min-h-[46px] rounded-xl bg-[#FAFAFA] text-sm font-bold text-[#09090B] transition hover:bg-[#E4E4E7] disabled:opacity-50"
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
