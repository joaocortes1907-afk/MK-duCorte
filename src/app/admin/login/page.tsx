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
    <div className="mk-app relative z-10 min-h-screen overflow-hidden bg-transparent flex flex-col items-center justify-center px-4 py-10">
      <main className="relative z-10 w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center gap-3">
          <div className="h-20 w-20 overflow-hidden rounded-2xl border border-[#f2b632]/40 bg-black shadow-[0_0_24px_rgba(242,182,50,0.18)]">
            <img
              src="/logo-mk.jpg"
              alt="MK duCorte"
              className="h-full w-full object-cover"
            />
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-white">
              MK <span className="mk-gold-text font-semibold">duCorte</span>
            </p>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f2b632]">
              Painel do Barbeiro
            </p>
          </div>
        </div>

        <div className="mk-card-glass mk-card-beam rounded-2xl border p-6 space-y-5">
          <div>
            <h1 className="text-xl font-bold text-white">Acesso Restrito</h1>
            <p className="mt-1 text-xs text-zinc-300">
              Entre com seu e-mail e senha de barbeiro para gerenciar a MK duCorte.
            </p>
          </div>

          {error && (
            <div role="alert" className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-300"
              >
                E-mail
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#f2b632]/80" aria-hidden="true" />
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@mkducorte.com.br"
                  className="w-full min-h-[48px] rounded-xl border border-white/15 bg-black/80 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-300"
              >
                Senha
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#f2b632]/80" aria-hidden="true" />
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[48px] rounded-xl border border-white/15 bg-black/80 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mk-btn-gold w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-xs font-bold uppercase tracking-wider disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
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
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 hover:text-[#f2b632] transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Voltar para a página de agendamentos
          </Link>
        </div>
      </main>
    </div>
  );
}
