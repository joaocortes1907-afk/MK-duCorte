"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Search,
  XCircle,
  MessageCircle,
  Loader2,
  Ticket,
  AlertCircle,
} from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { loadStoredBookings, saveStoredBooking } from "@/lib/client-storage";
import { maskBrPhoneInput } from "@/domain/phone";
import {
  buildWhatsAppUrl,
  formatCurrencyBRL,
  formatDurationMin,
  formatShopDateBR,
  formatShopTimeBR,
} from "@/lib/format";
import { STATUS_LABELS, type AppointmentStatus } from "@/domain/types";

interface ClientAppointmentItem {
  id: string;
  bookingCode: string;
  clientName: string;
  clientPhone: string;
  startAt: string;
  endAt: string;
  totalCents: number;
  totalDurationMin: number;
  status: AppointmentStatus;
  cancelReason: string | null;
  canCancelOnline: boolean;
  cancelBlockReason: string | null;
  services: Array<{
    id: string;
    serviceName: string;
    priceCents: number;
    durationMin: number;
  }>;
}

function StatusBadge({ status }: { status: AppointmentStatus }) {
  const styles: Record<AppointmentStatus, string> = {
    CONFIRMED: "bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/30",
    IN_CHAIR: "bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30",
    COMPLETED: "bg-white/10 text-zinc-200 border-white/20",
    CANCELLED_CLIENT: "bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30",
    CANCELLED_BARBER: "bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function MyAppointmentsClient({
  shopPhone,
  loggedClientName = null,
}: {
  shopPhone: string;
  loggedClientName?: string | null;
}) {
  const [appointments, setAppointments] = useState<ClientAppointmentItem[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [phoneInput, setPhoneInput] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [cancellingCode, setCancellingCode] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const fetchSaved = useCallback(async () => {
    if (loggedClientName) {
      try {
        const res = await fetch("/api/client/appointments");
        const data = await res.json();
        if (res.ok) {
          setAppointments(data.appointments ?? []);
        }
      } finally {
        setLoadingInitial(false);
      }
      return;
    }

    const saved = loadStoredBookings();
    if (saved.length === 0) {
      setLoadingInitial(false);
      return;
    }
    try {
      const res = await fetch("/api/appointments/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: saved.map((s) => ({ bookingCode: s.bookingCode, phone: s.phone })),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setAppointments(data.appointments ?? []);
      }
    } finally {
      setLoadingInitial(false);
    }
  }, [loggedClientName]);

  useEffect(() => {
    fetchSaved();
  }, [fetchSaved]);

  const handleManualLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearching(true);
    setSearchError(null);
    setActionFeedback(null);

    try {
      const res = await fetch("/api/appointments/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: phoneInput,
          bookingCode: codeInput.trim().toUpperCase(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSearchError(data.error ?? "Não foi possível consultar.");
        return;
      }
      const found: ClientAppointmentItem[] = data.appointments ?? [];
      if (found.length === 0) {
        setSearchError("Nenhum agendamento encontrado com este WhatsApp e código.");
        return;
      }

      const item = found[0];
      saveStoredBooking({ bookingCode: item.bookingCode, phone: item.clientPhone });
      setAppointments((prev) => {
        const filtered = prev.filter((p) => p.bookingCode !== item.bookingCode);
        return [item, ...filtered];
      });
      setCodeInput("");
    } catch {
      setSearchError("Erro de conexão ao consultar.");
    } finally {
      setSearching(false);
    }
  };

  const handleCancel = async (appt: ClientAppointmentItem) => {
    const confirmed = window.confirm(
      `Deseja cancelar seu agendamento ${appt.bookingCode} do dia ${formatShopDateBR(appt.startAt)} às ${formatShopTimeBR(appt.startAt)}?`
    );
    if (!confirmed) return;

    setCancellingCode(appt.bookingCode);
    setActionFeedback(null);
    try {
      const res = await fetch(`/api/appointments/${encodeURIComponent(appt.bookingCode)}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: appt.clientPhone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionFeedback(data.error ?? "Não foi possível cancelar.");
        return;
      }
      setAppointments((prev) =>
        prev.map((item) =>
          item.bookingCode === appt.bookingCode
            ? {
                ...item,
                status: "CANCELLED_CLIENT",
                canCancelOnline: false,
                cancelReason: "Cancelado pelo cliente via site",
              }
            : item
        )
      );
      setActionFeedback(`Agendamento ${appt.bookingCode} cancelado com sucesso.`);
    } catch {
      setActionFeedback("Erro de conexão ao cancelar.");
    } finally {
      setCancellingCode(null);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#070708] pb-12">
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
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-3 py-3 sm:px-4 sm:py-3.5">
          <Link href="/" className="shrink-0">
            <BrandMark size="sm" subtitle="Meus Agendamentos" />
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#242428] bg-[#111113] px-3 sm:px-3.5 text-xs sm:text-sm font-semibold text-zinc-200 transition hover:border-[#3A3A42] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4 text-zinc-300" />
            <span className="hidden sm:inline">Novo Agendamento</span>
            <span className="sm:hidden">Agendar</span>
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-3xl px-4 pt-6 space-y-6">
        {/* Manual Lookup Card */}
        <section className="rounded-2xl border border-[#242428] bg-[#111113]/75 p-5 space-y-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-500">
              Consulta Rápida
            </p>
            <h1 className="mt-0.5 text-xl font-bold text-white">Consultar Agendamento</h1>
            <p className="mt-1 text-xs text-zinc-400">
              Por segurança, informe seu WhatsApp e o código do agendamento (ex: MK-4F9A).
            </p>
          </div>

          <form onSubmit={handleManualLookup} className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <input
                type="tel"
                required
                value={phoneInput}
                onChange={(e) => setPhoneInput(maskBrPhoneInput(e.target.value))}
                placeholder="(63) 98428-5282"
                className="w-full min-h-[46px] rounded-xl border border-[#242428] bg-[#18181B] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
              />
            </div>
            <div className="sm:col-span-4">
              <input
                type="text"
                required
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="Código (ex: MK-4F9A)"
                className="w-full min-h-[46px] rounded-xl border border-[#242428] bg-[#18181B] px-3.5 text-sm uppercase text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={searching}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FAFAFA] px-4 text-sm font-bold text-[#09090B] transition hover:bg-[#E4E4E7] disabled:opacity-50"
              >
                {searching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                Buscar
              </button>
            </div>
          </form>

          {searchError && (
            <div className="flex items-center gap-2 rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-3 text-xs text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
              <span>{searchError}</span>
            </div>
          )}
        </section>

        {actionFeedback && (
          <div className="rounded-xl border border-[#3A3A42] bg-[#18181B] p-3.5 text-sm text-zinc-100">
            {actionFeedback}
          </div>
        )}

        {/* Saved & Found List */}
        <section className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-400">
            {loggedClientName
              ? `Agendamentos de ${loggedClientName}`
              : "Seus agendamentos neste dispositivo"}
          </h2>

          {loadingInitial ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#242428] bg-[#111113] py-12 text-sm text-zinc-400">
              <Loader2 className="h-5 w-5 animate-spin text-white" />
              Carregando agendamentos...
            </div>
          ) : appointments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#242428] bg-[#111113]/60 p-10 text-center space-y-2">
              <Ticket className="mx-auto h-8 w-8 text-zinc-600" />
              <p className="font-semibold text-zinc-300">Nenhum agendamento salvo aqui</p>
              <p className="text-xs text-zinc-500">
                Use a busca acima com seu WhatsApp e código, ou faça um novo agendamento.
              </p>
            </div>
          ) : (
            appointments.map((appt) => {
              const isFutureConfirmed = appt.status === "CONFIRMED";
              const whatsAppNotifyUrl = buildWhatsAppUrl(
                shopPhone,
                `Olá MK duCorte! Preciso falar sobre meu agendamento ${appt.bookingCode} (${formatShopDateBR(appt.startAt)} às ${formatShopTimeBR(appt.startAt)}).`
              );

              return (
                <article
                  key={appt.id}
                  className="rounded-2xl border border-[#242428] bg-[#111113] p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold tracking-wider text-white">
                          {appt.bookingCode}
                        </span>
                        <StatusBadge status={appt.status} />
                      </div>
                      <p className="mt-1 font-semibold text-zinc-200">{appt.clientName}</p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="flex items-center justify-end gap-1.5 text-sm font-bold text-white">
                        <Calendar className="h-4 w-4 text-zinc-400" />
                        {formatShopDateBR(appt.startAt)}
                      </p>
                      <p className="flex items-center justify-end gap-1.5 text-sm text-zinc-400">
                        <Clock className="h-3.5 w-3.5 text-zinc-500" />
                        {formatShopTimeBR(appt.startAt)} · {formatDurationMin(appt.totalDurationMin)}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#242428] bg-[#18181B] p-3 space-y-1 text-sm tabular-nums">
                    {appt.services.map((s) => (
                      <div key={s.id} className="flex justify-between text-zinc-300">
                        <span>{s.serviceName}</span>
                        <span>{formatCurrencyBRL(s.priceCents)}</span>
                      </div>
                    ))}
                    <div className="border-t border-[#242428] pt-2 mt-2 flex justify-between font-bold">
                      <span className="text-zinc-300">Total</span>
                      <span className="text-white">{formatCurrencyBRL(appt.totalCents)}</span>
                    </div>
                  </div>

                  {appt.status === "CANCELLED_BARBER" && appt.cancelReason && (
                    <div className="rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-3 text-xs text-red-200">
                      <strong>Motivo informado pela barbearia:</strong> {appt.cancelReason}
                    </div>
                  )}

                  {isFutureConfirmed && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      {appt.canCancelOnline ? (
                        <button
                          type="button"
                          disabled={cancellingCode === appt.bookingCode}
                          onClick={() => handleCancel(appt)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 text-xs font-semibold text-[#EF4444] transition hover:bg-[#EF4444]/20 disabled:opacity-50"
                        >
                          {cancellingCode === appt.bookingCode ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <XCircle className="h-4 w-4" />
                          )}
                          Cancelar Agendamento
                        </button>
                      ) : (
                        <div className="flex-1 rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-3 text-xs text-amber-200">
                          {appt.cancelBlockReason ||
                            "Falta menos de 2 horas para o horário. Avise o barbeiro pelo WhatsApp."}
                        </div>
                      )}

                      <a
                        href={whatsAppNotifyUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#22C55E]/30 bg-[#22C55E]/15 px-4 text-xs font-semibold text-[#22C55E] transition hover:bg-[#22C55E]/25"
                      >
                        <MessageCircle className="h-4 w-4" />
                        Avisar no WhatsApp
                      </a>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>
      </main>
    </div>
  );
}
