"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock, Mail, Loader2, ArrowLeft } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Falha ao fazer login.");
        return;
      }
      router.push("/admin/agenda");
      router.refresh();
    } catch {
      setError("Erro de conexão ao autenticar.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#070708] flex flex-col items-center justify-center px-4 py-10">
      <img
        src="/logo-mk.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute left-1/2 top-1/2 h-[520px] w-[520px] max-w-none -translate-x-1/2 -translate-y-1/2 object-contain opacity-[0.055] mix-blend-lighten blur-[1px]"
      />
      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center gap-3">
          <div className="h-20 w-20 overflow-hidden rounded-2xl border border-[#2A2A30] bg-black">
            <img
              src="/logo-mk.jpg"
              alt="MK duCorte"
              className="h-full w-full object-cover"
            />
          </div>
          <div>
            <p className="text-xl font-bold tracking-tight text-white">
              MK <span className="font-medium text-zinc-300">duCorte</span>
            </p>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-500">
              Painel do Barbeiro
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[#242428] bg-[#111113] p-6 space-y-5">
          <div>
            <h1 className="text-lg font-bold text-white">Acesso Restrito</h1>
            <p className="mt-1 text-xs text-zinc-400">
              Entre com seu e-mail e senha de barbeiro para gerenciar a MK duCorte.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400"
              >
                E-mail
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@mkducorte.com.br"
                  className="w-full min-h-[48px] rounded-xl border border-[#242428] bg-[#18181B] pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400"
              >
                Senha
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[48px] rounded-xl border border-[#242428] bg-[#18181B] pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FAFAFA] px-5 py-3 text-sm font-bold text-[#09090B] transition hover:bg-[#E4E4E7] disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Entrando...
                </>
              ) : (
                "Entrar no Painel"
              )}
            </button>
          </form>
        </div>

        <div className="text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar para a página de agendamentos
          </Link>
        </div>
      </div>
    </div>
  );
}
