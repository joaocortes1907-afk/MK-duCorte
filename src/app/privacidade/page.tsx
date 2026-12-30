import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ShieldCheck,
  Database,
  FileCheck2,
  Cookie,
  UserCheck,
  MapPin,
  MessageCircle,
  User,
} from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { buildWhatsAppUrl } from "@/lib/format";

export const metadata: Metadata = {
  title: "Política de Privacidade (LGPD) | Barbearia MK duCorte",
  description:
    "Saiba como a Barbearia MK duCorte trata e protege seus dados pessoais em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).",
};

const SHOP_WHATSAPP_URL = buildWhatsAppUrl(
  "63984285282",
  "Olá Barbearia MK duCorte! Gostaria de falar sobre privacidade e meus dados pessoais (LGPD)."
);

export default function PrivacidadePage() {
  return (
    <div className="mk-app relative z-10 min-h-screen bg-transparent pb-16">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-black/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-3 py-3 sm:px-4 sm:py-3.5">
          <Link href="/" className="shrink-0">
            <BrandMark size="sm" subtitle="Privacidade & LGPD" />
          </Link>
          <Link
            href="/"
            className="mk-pill-nav inline-flex min-h-[42px] items-center gap-1.5 px-4 text-xs font-semibold uppercase tracking-wider"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Voltar ao Início
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-3xl px-4 pt-8 space-y-6">
        {/* Cabeçalho */}
        <section className="mk-card-glass mk-card-beam rounded-2xl border border-[#f2b632]/30 p-6 sm:p-8 space-y-3">
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f2b632]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Lei nº 13.709/2018 — LGPD</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Política de <span className="mk-gold-text">Privacidade</span>
          </h1>
          <p className="text-sm leading-relaxed text-zinc-300">
            A <strong className="text-white">Barbearia MK duCorte</strong> respeita a sua
            privacidade e trata seus dados pessoais com transparência, segurança e apenas para o
            estritamente necessário ao seu atendimento, em conformidade com a Lei Geral de Proteção
            de Dados Pessoais (LGPD — Lei nº 13.709/2018).
          </p>
        </section>

        {/* 1. Controlador */}
        <section className="mk-card-glass rounded-2xl border p-6 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#f2b632]/35 bg-[#f2b632]/10 text-[#f2b632]">
              <MapPin className="h-4 w-4" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-white">1. Controlador dos Dados</h2>
          </div>
          <p className="text-sm leading-relaxed text-zinc-300">
            <strong className="text-white">Barbearia MK duCorte</strong>
            <br />
            Quadra ARSO 121, Av. LO 27, 20 — Plano Diretor Sul, Palmas/TO
            <br />
            WhatsApp:{" "}
            <a
              href={SHOP_WHATSAPP_URL}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-[#f2b632] underline decoration-[#f2b632]/50 underline-offset-2 hover:text-[#ffe799]"
            >
              (63) 98428-5282
            </a>
          </p>
        </section>

        {/* 2. Dados Coletados */}
        <section className="mk-card-glass rounded-2xl border p-6 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#f2b632]/35 bg-[#f2b632]/10 text-[#f2b632]">
              <Database className="h-4 w-4" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-white">2. Dados Coletados</h2>
          </div>
          <p className="text-sm leading-relaxed text-zinc-300">
            Coletamos somente as informações necessárias para agendar e acompanhar seus
            atendimentos:
          </p>
          <ul className="space-y-1.5 text-sm text-zinc-300 list-disc pl-5 marker:text-[#f2b632]">
            <li>
              <strong className="text-zinc-100">Nome</strong> e{" "}
              <strong className="text-zinc-100">WhatsApp</strong> para identificação e confirmação
              do agendamento;
            </li>
            <li>
              <strong className="text-zinc-100">E-mail</strong> (opcional, utilizado apenas caso
              você opte por criar sua conta no Clube MK duCorte);
            </li>
            <li>
              <strong className="text-zinc-100">Histórico de agendamentos</strong>,{" "}
              <strong className="text-zinc-100">avaliações de atendimento</strong> e{" "}
              <strong className="text-zinc-100">pontos de fidelidade</strong> acumulados.
            </li>
          </ul>
        </section>

        {/* 3. Finalidade e Base Legal */}
        <section className="mk-card-glass rounded-2xl border p-6 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#f2b632]/35 bg-[#f2b632]/10 text-[#f2b632]">
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-white">3. Finalidade e Base Legal</h2>
          </div>
          <p className="text-sm leading-relaxed text-zinc-300">
            Os dados são utilizados exclusivamente para:
          </p>
          <ul className="space-y-1.5 text-sm text-zinc-300 list-disc pl-5 marker:text-[#f2b632]">
            <li>Execução do agendamento online e organização da agenda da barbearia;</li>
            <li>Gestão do atendimento presencial e melhoria contínua dos serviços;</li>
            <li>Acúmulo e resgate de pontos no programa de fidelidade;</li>
            <li>
              Comunicação direta sobre confirmações, reagendamentos ou cancelamentos de horários.
            </li>
          </ul>
          <p className="text-xs leading-relaxed text-zinc-400">
            Bases legais aplicáveis: execução de contrato ou de procedimentos preliminares (Art. 7º,
            V) e legítimo interesse para gestão do atendimento (Art. 7º, IX da LGPD). Não vendemos
            nem compartilhamos seus dados com terceiros para fins publicitários.
          </p>
        </section>

        {/* 4. Cookies e Armazenamento Local */}
        <section className="mk-card-glass rounded-2xl border p-6 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#f2b632]/35 bg-[#f2b632]/10 text-[#f2b632]">
              <Cookie className="h-4 w-4" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-white">4. Cookies e Armazenamento Local</h2>
          </div>
          <p className="text-sm leading-relaxed text-zinc-300">
            Utilizamos apenas{" "}
            <strong className="text-white">
              cookies estritamente necessários de autenticação (HttpOnly)
            </strong>{" "}
            para manter sua conta conectada com segurança, além de{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs text-[#f2b632]">
              localStorage
            </code>{" "}
            no seu navegador para salvar os códigos das suas reservas e facilitar a consulta rápida
            em &ldquo;Meus Agendamentos&rdquo;.
          </p>
          <p className="rounded-xl border border-[#f2b632]/25 bg-[#f2b632]/[0.06] px-4 py-3 text-xs font-medium text-zinc-200">
            Zero cookies de anúncios, pixels de marketing ou rastreamento de terceiros.
          </p>
        </section>

        {/* 5. Direitos do Titular */}
        <section className="mk-card-glass rounded-2xl border p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#f2b632]/35 bg-[#f2b632]/10 text-[#f2b632]">
              <UserCheck className="h-4 w-4" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-white">
              5. Direitos do Titular (Art. 18 da LGPD)
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-zinc-300">
            A qualquer momento, você pode exercer seus direitos de acesso, correção de dados
            incompletos ou desatualizados e exclusão da sua conta diretamente na página do seu{" "}
            <Link
              href="/perfil"
              className="font-semibold text-[#f2b632] underline decoration-[#f2b632]/50 underline-offset-2 hover:text-[#ffe799]"
            >
              Perfil (/perfil)
            </Link>
            , ou entrando em contato conosco pelo WhatsApp da barbearia.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/perfil"
              className="mk-btn-gold inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 text-xs font-bold uppercase tracking-wider"
            >
              <User className="h-4 w-4" aria-hidden="true" />
              Gerenciar Minha Conta
            </Link>
            <a
              href={SHOP_WHATSAPP_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#22C55E]/35 bg-[#22C55E]/15 px-5 text-xs font-semibold text-[#22C55E] transition hover:bg-[#22C55E]/25"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Falar pelo WhatsApp
            </a>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/15 bg-black/70 px-5 text-xs font-semibold text-zinc-300 transition hover:border-[#f2b632]/60 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Voltar para Agendamento
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
