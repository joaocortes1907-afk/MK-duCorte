"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Phone,
  Mail,
  Star,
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

  return (
    <div className="min-h-screen bg-[#09090B] pb-16">
      <header className="sticky top-0 z-30 border-b border-[#27272F] bg-[#09090B]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3.5">
          <Link href="/">
            <BrandMark size="sm" subtitle="Minha Conta" />
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/meus-agendamentos"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#27272F] bg-[#141418] px-3 text-xs font-semibold text-zinc-200 hover:border-[#E5A93B]/50"
            >
              <CalendarCheck className="h-4 w-4 text-[#E5A93B]" />
              <span className="hidden sm:inline">Agendamentos</span>
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#27272F] bg-[#141418] px-3 text-xs font-semibold text-zinc-200 hover:border-[#E5A93B]/50"
            >
              <ArrowLeft className="h-4 w-4 text-[#E5A93B]" />
              Agendar
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-6 space-y-6">
        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#27272F] bg-[#141418] py-16 text-sm text-zinc-400">
            <Loader2 className="h-5 w-5 animate-spin text-[#E5A93B]" />
            Carregando...
          </div>
        ) : !client ? (
          /* LOGIN / REGISTER CARD */
          <section className="rounded-2xl border border-[#27272F] bg-[#141418] p-6 space-y-5">
            <div className="space-y-1">
              <h1 className="text-xl font-extrabold text-white">
                Clube de Fidelidade MK <span className="text-[#E5A93B]">duCorte</span>
              </h1>
              <p className="text-xs text-zinc-400">
                Crie sua conta ou entre para acumular pontos a cada atendimento concluído (1 ponto por
                R$ 1,00).
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#27272F] bg-[#09090B] p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthTab("login");
                  setAuthError(null);
                }}
                className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition ${
                  authTab === "login" ? "bg-[#E5A93B] text-[#09090B]" : "text-zinc-400 hover:text-white"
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
                    ? "bg-[#E5A93B] text-[#09090B]"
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
                  <label className="mb-1 block text-xs text-zinc-400">E-mail ou Celular</label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="seu@email.com ou (63) 98428-5282"
                    className="w-full min-h-[46px] rounded-xl border border-[#27272F] bg-[#09090B] px-3.5 text-sm text-white focus:border-[#E5A93B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Senha</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[46px] rounded-xl border border-[#27272F] bg-[#09090B] px-3.5 text-sm text-white focus:border-[#E5A93B] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full min-h-[48px] rounded-xl bg-[#E5A93B] text-sm font-extrabold text-[#09090B] hover:bg-[#D4982C] disabled:opacity-50"
                >
                  {authSubmitting ? "Entrando..." : "Entrar na Minha Conta"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Nome Completo</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Ex: João Cortes"
                    className="w-full min-h-[46px] rounded-xl border border-[#27272F] bg-[#09090B] px-3.5 text-sm text-white focus:border-[#E5A93B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Celular (WhatsApp)</label>
                  <input
                    type="tel"
                    required
                    value={regPhone}
                    onChange={(e) => setRegPhone(maskBrPhoneInput(e.target.value))}
                    placeholder="(63) 98428-5282"
                    className="w-full min-h-[46px] rounded-xl border border-[#27272F] bg-[#09090B] px-3.5 text-sm text-white focus:border-[#E5A93B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">E-mail</label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="seu@email.com"
                    className="w-full min-h-[46px] rounded-xl border border-[#27272F] bg-[#09090B] px-3.5 text-sm text-white focus:border-[#E5A93B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Senha (mín. 6 caracteres)</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[46px] rounded-xl border border-[#27272F] bg-[#09090B] px-3.5 text-sm text-white focus:border-[#E5A93B] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full min-h-[48px] rounded-xl bg-[#E5A93B] text-sm font-extrabold text-[#09090B] hover:bg-[#D4982C] disabled:opacity-50"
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
                <CheckCircle2 className="h-4 w-4" />
                {feedback}
              </div>
            )}

            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-extrabold text-white">{client.name}</h1>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#27272F] bg-[#141418] px-3 text-xs font-semibold text-zinc-400 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sair
              </button>
            </div>

            {/* Suas Informações */}
            <section className="rounded-2xl border border-[#27272F] bg-[#141418] p-5 space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
                Suas informações
              </h2>

              <div className="space-y-3.5">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#27272F] bg-[#09090B] text-[#E5A93B]">
                    <Phone className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs text-zinc-400">Celular</p>
                    <p className="text-sm font-semibold text-white">{formatBrPhone(client.phone)}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#27272F] bg-[#09090B] text-[#E5A93B]">
                    <Mail className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs text-zinc-400">E-mail</p>
                    <p className="text-sm font-semibold text-white">{client.email}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E5A93B]/40 bg-[#E5A93B]/15 text-[#E5A93B]">
                    <Star className="h-4 w-4 fill-[#E5A93B]" />
                  </div>
                  <div>
                    <p className="text-xs text-zinc-400">Programa de Fidelidade</p>
                    <p className="text-base font-extrabold text-[#E5A93B]">
                      {client.loyaltyPoints} pontos acumulados
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Action Buttons */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={openEdit}
                className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl border border-[#27272F] bg-[#141418] text-sm font-semibold text-white hover:border-[#E5A93B]/60"
              >
                <Pencil className="h-4 w-4 text-[#E5A93B]" />
                Editar perfil
              </button>

              <button
                type="button"
                onClick={() => {
                  setPasswordError(null);
                  setShowPasswordModal(true);
                }}
                className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl border border-[#27272F] bg-[#141418] text-sm font-semibold text-white hover:border-[#E5A93B]/60"
              >
                <Lock className="h-4 w-4 text-[#E5A93B]" />
                Alterar senha
              </button>

              <button
                type="button"
                onClick={handleDeleteAccount}
                className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-[#E5A93B] text-sm font-extrabold text-[#09090B] hover:bg-[#D4982C]"
              >
                <Trash2 className="h-4 w-4" />
                Excluir conta
              </button>
            </div>

            {/* Loyalty History */}
            <section className="rounded-2xl border border-[#27272F] bg-[#141418] p-5 space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
                Histórico de Pontos
              </h2>
              {client.loyaltyTransactions.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  Você ainda não possui movimentações de pontos. Ao concluir seu próximo atendimento,
                  seus pontos aparecerão aqui!
                </p>
              ) : (
                <div className="divide-y divide-[#27272F]">
                  {client.loyaltyTransactions.map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between py-2.5 text-sm">
                      <div>
                        <p className="font-medium text-zinc-200">{tx.description}</p>
                        <p className="text-xs text-zinc-500">{formatShopDateBR(tx.createdAt)}</p>
                      </div>
                      <span
                        className={`font-bold ${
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#27272F] bg-[#141418] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Editar Perfil</h2>
              <button type="button" onClick={() => setShowEditModal(false)} className="text-zinc-400 hover:text-white">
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
                <label className="mb-1 block text-xs text-zinc-400">Nome</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#27272F] bg-[#09090B] px-3 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Celular</label>
                <input
                  type="tel"
                  required
                  value={editPhone}
                  onChange={(e) => setEditPhone(maskBrPhoneInput(e.target.value))}
                  className="w-full min-h-[44px] rounded-xl border border-[#27272F] bg-[#09090B] px-3 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">E-mail</label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#27272F] bg-[#09090B] px-3 text-sm text-white"
                />
              </div>
              <button
                type="submit"
                disabled={editSaving}
                className="w-full min-h-[46px] rounded-xl bg-[#E5A93B] text-sm font-bold text-[#09090B] hover:bg-[#D4982C] disabled:opacity-50"
              >
                {editSaving ? "Salvando..." : "Salvar Alterações"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Alterar Senha */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#27272F] bg-[#141418] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Alterar Senha</h2>
              <button type="button" onClick={() => setShowPasswordModal(false)} className="text-zinc-400 hover:text-white">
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
                <label className="mb-1 block text-xs text-zinc-400">Senha Atual</label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#27272F] bg-[#09090B] px-3 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Nova Senha (mín. 6 caracteres)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#27272F] bg-[#09090B] px-3 text-sm text-white"
                />
              </div>
              <button
                type="submit"
                disabled={passwordSaving}
                className="w-full min-h-[46px] rounded-xl bg-[#E5A93B] text-sm font-bold text-[#09090B] hover:bg-[#D4982C] disabled:opacity-50"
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
