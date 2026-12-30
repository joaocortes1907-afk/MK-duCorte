"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  CalendarClock,
  Clock,
  Search,
  X,
  XCircle,
  MessageCircle,
  Loader2,
  Ticket,
  AlertCircle,
  Scissors,
  Star,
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
import {
  addDaysToDateString,
  getDayOfWeek,
  toShopDateString,
} from "@/lib/timezone";
import { DAY_SHORT_PT, STATUS_LABELS, type AppointmentStatus } from "@/domain/types";

interface AvailabilitySlot {
  time: string;
  startAt: string;
  endAt: string;
}

interface ClientAppointmentItem {
  id: string;
  bookingCode: string;
  clientName: string;
  clientPhone: string;
  startAt: string;
  endAt: string;
  totalCents: number;
  totalDurationMin: number;
  barberId?: string;
  barberName?: string | null;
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
  review?: {
    id: string;
    rating: number;
    comment: string | null;
    createdAt: string;
  } | null;
}

const RATING_LABELS: Record<number, string> = {
  1: "1 — Ruim",
  2: "2 — Regular",
  3: "3 — Bom",
  4: "4 — Muito bom",
  5: "5 — Excelente",
};

function StatusBadge({ status }: { status: AppointmentStatus }) {
  const styles: Record<AppointmentStatus, string> = {
    CONFIRMED: "bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/30",
    IN_CHAIR: "bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30",
    COMPLETED: "bg-white/10 text-zinc-200 border-white/20",
    CANCELLED_CLIENT: "bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30",
    CANCELLED_BARBER: "bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30",
    NO_SHOW: "bg-orange-500/15 text-orange-400 border-orange-500/30",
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

  // Reschedule modal state
  const [businessHours, setBusinessHours] = useState<
    Array<{ dayOfWeek: number; isOpen: boolean }>
  >([]);
  const [rescheduleTarget, setRescheduleTarget] = useState<ClientAppointmentItem | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTime, setRescheduleTime] = useState("");
  const [availableSlots, setAvailableSlots] = useState<AvailabilitySlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsNotice, setSlotsNotice] = useState<string | null>(null);
  const [rescheduling, setRescheduling] = useState(false);
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  // Review modal state
  const [reviewTarget, setReviewTarget] = useState<ClientAppointmentItem | null>(null);
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewHoverRating, setReviewHoverRating] = useState<number | null>(null);
  const [reviewComment, setReviewComment] = useState<string>("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const openReviewModal = (appt: ClientAppointmentItem) => {
    setReviewTarget(appt);
    setReviewRating(5);
    setReviewHoverRating(null);
    setReviewComment("");
    setReviewError(null);
  };

  const closeReviewModal = useCallback(() => {
    if (submittingReview) return;
    setReviewTarget(null);
    setReviewHoverRating(null);
    setReviewError(null);
  }, [submittingReview]);

  useEffect(() => {
    if (!reviewTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeReviewModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [reviewTarget, closeReviewModal]);

  const handleSubmitReview = async () => {
    if (!reviewTarget || reviewRating < 1 || reviewRating > 5) return;
    setSubmittingReview(true);
    setReviewError(null);
    setActionFeedback(null);

    const trimmedComment = reviewComment.trim() || null;

    try {
      const res = await fetch(
        `/api/appointments/${encodeURIComponent(reviewTarget.bookingCode)}/review`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: reviewTarget.clientPhone,
            rating: reviewRating,
            comment: trimmedComment,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setReviewError(data.error ?? "Não foi possível enviar sua avaliação. Tente novamente.");
        return;
      }

      const savedReview = {
        id: data.review?.id ?? `${reviewTarget.id}-review`,
        rating: data.review?.rating ?? reviewRating,
        comment: data.review?.comment !== undefined ? data.review.comment : trimmedComment,
        createdAt: data.review?.createdAt ?? new Date().toISOString(),
      };

      setAppointments((prev) =>
        prev.map((item) =>
          item.bookingCode === reviewTarget.bookingCode
            ? { ...item, review: savedReview }
            : item
        )
      );

      setReviewTarget(null);
      setReviewHoverRating(null);
      setReviewComment("");
      setActionFeedback("Obrigado pela sua avaliação!");
    } catch {
      setReviewError("Erro de conexão ao enviar avaliação.");
    } finally {
      setSubmittingReview(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    fetch("/api/shop")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.businessHours)) {
          setBusinessHours(
            data.businessHours.map((h: { dayOfWeek: number; isOpen: boolean }) => ({
              dayOfWeek: h.dayOfWeek,
              isOpen: Boolean(h.isOpen),
            }))
          );
        }
      })
      .catch(() => {
        // ignore; fallback allows selecting days if shop hours unavailable
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const hoursByDay = useMemo(() => {
    const map = new Map<number, boolean>();
    for (const h of businessHours) {
      map.set(h.dayOfWeek, h.isOpen);
    }
    return map;
  }, [businessHours]);

  const upcomingDates = useMemo(() => {
    const todayStr = toShopDateString(new Date());
    return Array.from({ length: 31 }, (_, index) => {
      const dateStr = addDaysToDateString(todayStr, index);
      const [, month, day] = dateStr.split("-");
      const dow = getDayOfWeek(dateStr);
      const dayLabel =
        index === 0 ? "Hoje" : index === 1 ? "Amanhã" : DAY_SHORT_PT[dow] ?? "";
      const isOpen = hoursByDay.size > 0 ? (hoursByDay.get(dow) ?? false) : true;
      return {
        dateStr,
        dayLabel,
        shortDate: `${day}/${month}`,
        isOpen,
      };
    });
  }, [hoursByDay]);

  const openRescheduleModal = (appt: ClientAppointmentItem) => {
    const todayStr = toShopDateString(new Date());
    const firstOpenDate = upcomingDates.find((d) => d.isOpen);
    const initialDate = firstOpenDate ? firstOpenDate.dateStr : todayStr;

    setRescheduleTarget(appt);
    setRescheduleDate(initialDate);
    setRescheduleTime("");
    setAvailableSlots([]);
    setSlotsNotice(null);
    setRescheduleError(null);
  };

  useEffect(() => {
    if (!rescheduleTarget || hoursByDay.size === 0) return;
    const current = upcomingDates.find((d) => d.dateStr === rescheduleDate);
    if (current && !current.isOpen) {
      const firstOpen = upcomingDates.find((d) => d.isOpen);
      if (firstOpen) {
        setRescheduleDate(firstOpen.dateStr);
      }
    }
  }, [rescheduleTarget, rescheduleDate, hoursByDay, upcomingDates]);

  const closeRescheduleModal = () => {
    if (rescheduling) return;
    setRescheduleTarget(null);
    setRescheduleError(null);
  };

  useEffect(() => {
    if (!rescheduleTarget || !rescheduleDate) return;
    const controller = new AbortController();
    setLoadingSlots(true);
    setAvailableSlots([]);
    setRescheduleTime("");
    setSlotsNotice(null);
    setRescheduleError(null);

    const fetchSlots = async () => {
      try {
        const barberParam = rescheduleTarget.barberId
          ? `&barberId=${encodeURIComponent(rescheduleTarget.barberId)}`
          : "";
        const res = await fetch(
          `/api/availability?date=${encodeURIComponent(rescheduleDate)}&durationMin=${encodeURIComponent(String(rescheduleTarget.totalDurationMin))}${barberParam}`,
          { signal: controller.signal }
        );
        const data = await res.json();
        if (controller.signal.aborted) return;

        if (!res.ok) {
          setSlotsNotice(data.error ?? "Não foi possível carregar os horários.");
          return;
        }
        if (data.isEmergencyClosed) {
          setSlotsNotice(
            data.emergencyReason
              ? `Barbearia fechada: ${data.emergencyReason}`
              : "A barbearia está fechada temporariamente nesta data."
          );
          return;
        }
        const slots: AvailabilitySlot[] = Array.isArray(data.slots) ? data.slots : [];
        setAvailableSlots(slots);
        if (slots.length === 0) {
          setSlotsNotice(
            data.isOpen === false
              ? "A barbearia não funciona neste dia."
              : "Nenhum horário disponível nesta data."
          );
        }
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setSlotsNotice("Erro de conexão ao buscar horários.");
      } finally {
        if (!controller.signal.aborted) {
          setLoadingSlots(false);
        }
      }
    };

    fetchSlots();
    return () => controller.abort();
  }, [rescheduleTarget, rescheduleDate]);

  const handleConfirmReschedule = async () => {
    if (!rescheduleTarget || !rescheduleDate || !rescheduleTime) return;
    setRescheduling(true);
    setRescheduleError(null);
    setActionFeedback(null);

    const selectedSlot = availableSlots.find((s) => s.time === rescheduleTime);

    try {
      const res = await fetch(
        `/api/appointments/${encodeURIComponent(rescheduleTarget.bookingCode)}/reschedule`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: rescheduleTarget.clientPhone,
            date: rescheduleDate,
            time: rescheduleTime,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setRescheduleError(data.error ?? "Não foi possível reagendar. Tente outro horário.");
        return;
      }

      const newStartAt: string =
        data.appointment?.startAt ?? data.startAt ?? selectedSlot?.startAt ?? rescheduleTarget.startAt;
      const newEndAt: string =
        data.appointment?.endAt ?? data.endAt ?? selectedSlot?.endAt ?? rescheduleTarget.endAt;

      setAppointments((prev) =>
        prev.map((item) =>
          item.bookingCode === rescheduleTarget.bookingCode
            ? {
                ...item,
                startAt: newStartAt,
                endAt: newEndAt,
              }
            : item
        )
      );

      const bookingCode = rescheduleTarget.bookingCode;
      setRescheduleTarget(null);
      setActionFeedback(
        `Agendamento ${bookingCode} reagendado para ${formatShopDateBR(newStartAt)} às ${formatShopTimeBR(newStartAt)}.`
      );
    } catch {
      setRescheduleError("Erro de conexão ao reagendar.");
    } finally {
      setRescheduling(false);
    }
  };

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
    <div className="mk-app relative z-10 min-h-screen bg-transparent pb-12">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-black/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-3 py-3 sm:px-4 sm:py-3.5">
          <Link href="/" className="shrink-0">
            <BrandMark size="sm" subtitle="Meus Agendamentos" />
          </Link>
          <Link
            href="/"
            className="mk-pill-nav inline-flex min-h-[42px] items-center gap-1.5 px-4 text-xs font-semibold uppercase tracking-wider"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Novo Agendamento</span>
            <span className="sm:hidden">Agendar</span>
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-3xl px-4 pt-6 space-y-6">
        {/* Manual Lookup Card */}
        <section className="mk-card-glass mk-card-beam rounded-2xl border p-5 space-y-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f2b632]">
              Consulta Rápida
            </p>
            <h1 className="mt-1 text-2xl font-bold text-white">Consultar Agendamento</h1>
            <p className="mt-1 text-xs text-zinc-300">
              Por segurança, informe seu WhatsApp e o código do agendamento (ex: MK-4F9A).
            </p>
          </div>

          <form onSubmit={handleManualLookup} className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <input
                type="tel"
                required
                aria-label="WhatsApp com DDD"
                value={phoneInput}
                onChange={(e) => setPhoneInput(maskBrPhoneInput(e.target.value))}
                placeholder="(63) 98428-5282"
                className="w-full min-h-[46px] rounded-xl border border-white/15 bg-black/80 px-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-4">
              <input
                type="text"
                required
                aria-label="Código do agendamento"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="Código (ex: MK-4F9A)"
                className="w-full min-h-[46px] rounded-xl border border-white/15 bg-black/80 px-3.5 text-sm uppercase text-white placeholder:text-zinc-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={searching}
                className="mk-btn-gold w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-full px-4 text-xs font-bold uppercase tracking-wider disabled:opacity-50"
              >
                {searching ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="h-4 w-4" aria-hidden="true" />
                )}
                Buscar
              </button>
            </div>
          </form>

          {searchError && (
            <div role="alert" className="flex items-center gap-2 rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-3 text-xs text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" aria-hidden="true" />
              <span>{searchError}</span>
            </div>
          )}
        </section>

        {actionFeedback && (
          <div role="status" className="mk-card-glass rounded-xl border border-[#f2b632]/40 p-3.5 text-sm text-zinc-100">
            {actionFeedback}
          </div>
        )}

        {/* Saved & Found List */}
        <section className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-[#f2b632]">
            {loggedClientName
              ? `Agendamentos de ${loggedClientName}`
              : "Seus agendamentos neste dispositivo"}
          </h2>

          {loadingInitial ? (
            <div className="mk-card-glass flex items-center justify-center gap-2 rounded-2xl border py-12 text-sm text-zinc-300">
              <Loader2 className="h-5 w-5 animate-spin text-[#f2b632]" aria-hidden="true" />
              Carregando agendamentos...
            </div>
          ) : appointments.length === 0 ? (
            <div className="mk-card-glass rounded-2xl border border-dashed border-white/15 p-10 text-center space-y-2">
              <Ticket className="mx-auto h-8 w-8 text-[#f2b632]/70" aria-hidden="true" />
              <p className="font-semibold text-zinc-200">Nenhum agendamento salvo aqui</p>
              <p className="text-xs text-zinc-400">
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
                  className="mk-card-glass rounded-2xl border border-l-4 border-l-[#f2b632] p-5 space-y-4 transition hover:border-[#f2b632]/60"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold tracking-wider text-[#f2b632]">
                          {appt.bookingCode}
                        </span>
                        <StatusBadge status={appt.status} />
                      </div>
                      <p className="mt-1 font-semibold text-white">{appt.clientName}</p>
                      {appt.barberName && (
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-400">
                          <Scissors className="h-3.5 w-3.5 text-[#f2b632]/80" aria-hidden="true" />
                          <span>
                            Profissional:{" "}
                            <strong className="font-medium text-zinc-200">
                              {appt.barberName}
                            </strong>
                          </span>
                        </p>
                      )}
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="flex items-center justify-end gap-1.5 text-sm font-bold text-white">
                        <Calendar className="h-4 w-4 text-[#f2b632]" aria-hidden="true" />
                        {formatShopDateBR(appt.startAt)}
                      </p>
                      <p className="flex items-center justify-end gap-1.5 text-sm text-zinc-300">
                        <Clock className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                        {formatShopTimeBR(appt.startAt)} · {formatDurationMin(appt.totalDurationMin)}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-black/50 p-3.5 space-y-1.5 text-sm tabular-nums">
                    {appt.services.map((s) => (
                      <div key={s.id} className="flex justify-between text-zinc-200">
                        <span>{s.serviceName}</span>
                        <span>{formatCurrencyBRL(s.priceCents)}</span>
                      </div>
                    ))}
                    <div className="border-t border-white/10 pt-2 mt-2 flex justify-between font-bold">
                      <span className="text-zinc-300">Total</span>
                      <span className="text-[#f2b632] text-base">{formatCurrencyBRL(appt.totalCents)}</span>
                    </div>
                  </div>

                  {appt.status === "CANCELLED_BARBER" && appt.cancelReason && (
                    <div className="rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-3 text-xs text-red-200">
                      <strong>Motivo informado pela barbearia:</strong> {appt.cancelReason}
                    </div>
                  )}

                  {appt.status === "COMPLETED" && (
                    <div className="pt-1">
                      {appt.review ? (
                        <div className="rounded-xl border border-[#f2b632]/25 bg-[#f2b632]/[0.06] p-3.5 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <div
                              className="flex items-center gap-0.5"
                              aria-label={`Nota ${appt.review.rating} de 5`}
                            >
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  className={`h-4 w-4 ${
                                    star <= appt.review!.rating
                                      ? "fill-[#f2b632] text-[#f2b632]"
                                      : "text-zinc-600"
                                  }`}
                                  aria-hidden="true"
                                />
                              ))}
                            </div>
                            <span className="text-xs font-semibold text-[#f2b632]">
                              Sua avaliação: {appt.review.rating}/5
                            </span>
                          </div>
                          {appt.review.comment && (
                            <p className="text-xs leading-relaxed text-zinc-400">
                              “{appt.review.comment}”
                            </p>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openReviewModal(appt)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#f2b632]/50 bg-[#f2b632]/15 px-4 text-xs font-semibold text-[#f2b632] transition hover:bg-[#f2b632]/25"
                        >
                          <Star className="h-4 w-4 fill-[#f2b632]" aria-hidden="true" />
                          Avaliar Barbeiro
                        </button>
                      )}
                    </div>
                  )}

                  {isFutureConfirmed && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      {appt.canCancelOnline ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={cancellingCode === appt.bookingCode}
                            onClick={() => openRescheduleModal(appt)}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#f2b632]/40 bg-[#f2b632]/10 px-4 text-xs font-semibold text-[#f2b632] transition hover:bg-[#f2b632]/20 disabled:opacity-50"
                          >
                            <CalendarClock className="h-4 w-4" aria-hidden="true" />
                            Reagendar
                          </button>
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
                        </div>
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

      {/* Modal: Reagendar Agendamento */}
      {rescheduleTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reschedule-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="mk-card-glass w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[#f2b632]/30 p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f2b632]">
                  Reagendamento Rápido
                </p>
                <h2 id="reschedule-modal-title" className="mt-0.5 text-lg font-bold text-white">
                  Reagendar {rescheduleTarget.bookingCode}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Fechar modal"
                onClick={closeRescheduleModal}
                disabled={rescheduling}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-50"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Current appointment summary */}
            <div className="rounded-xl border border-white/10 bg-black/60 p-3.5 space-y-1.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 text-zinc-300 tabular-nums">
                <span className="text-zinc-400">Horário atual:</span>
                <span className="font-semibold text-white">
                  {formatShopDateBR(rescheduleTarget.startAt)} às{" "}
                  {formatShopTimeBR(rescheduleTarget.startAt)} ·{" "}
                  {formatDurationMin(rescheduleTarget.totalDurationMin)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-zinc-300">
                <span className="text-zinc-400">Serviços:</span>
                <span className="text-right font-medium text-zinc-200">
                  {rescheduleTarget.services.map((s) => s.serviceName).join(", ")}
                </span>
              </div>
              {rescheduleTarget.barberName && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-zinc-300">
                  <span className="text-zinc-400">Profissional:</span>
                  <span className="font-medium text-zinc-200">
                    {rescheduleTarget.barberName}
                  </span>
                </div>
              )}
            </div>

            {/* Date selector (next 30 days) */}
            <div className="space-y-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Escolha a nova data
              </label>
              <div className="flex gap-2 overflow-x-auto pb-2">
                {upcomingDates.map((d) => {
                  const isSelected = rescheduleDate === d.dateStr;
                  return (
                    <button
                      key={d.dateStr}
                      type="button"
                      disabled={!d.isOpen}
                      onClick={() => setRescheduleDate(d.dateStr)}
                      className={`shrink-0 min-w-[74px] rounded-xl border px-3 py-2 text-center transition tabular-nums ${
                        !d.isOpen
                          ? "cursor-not-allowed border-white/5 bg-black/40 text-zinc-600 opacity-50"
                          : isSelected
                            ? "border-[#f2b632] bg-[#f2b632] text-black shadow-[0_0_16px_rgba(242,182,50,0.3)]"
                            : "border-white/15 bg-black/70 text-zinc-300 hover:border-[#f2b632]/60 hover:text-white"
                      }`}
                    >
                      <span
                        className={`block text-[10px] font-bold uppercase tracking-wider ${
                          !d.isOpen
                            ? "text-zinc-600"
                            : isSelected
                              ? "text-black/80"
                              : "text-zinc-400"
                        }`}
                      >
                        {d.dayLabel}
                      </span>
                      <span className="block text-sm font-bold">{d.shortDate}</span>
                      {!d.isOpen && (
                        <span className="block text-[10px] font-semibold text-zinc-500">
                          Fechado
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Available time slots */}
            <div className="space-y-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Horários disponíveis
              </label>
              {loadingSlots ? (
                <div className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-black/50 py-8 text-xs text-zinc-300">
                  <Loader2 className="h-4 w-4 animate-spin text-[#f2b632]" aria-hidden="true" />
                  Buscando horários disponíveis...
                </div>
              ) : availableSlots.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/15 bg-black/40 p-5 text-center text-xs text-zinc-400">
                  {slotsNotice ?? "Nenhum horário disponível nesta data."}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 max-h-52 overflow-y-auto pr-1">
                  {availableSlots.map((slot) => {
                    const isSelected = rescheduleTime === slot.time;
                    return (
                      <button
                        key={slot.time}
                        type="button"
                        onClick={() => {
                          setRescheduleTime(slot.time);
                          setRescheduleError(null);
                        }}
                        className={`min-h-[42px] rounded-xl border text-xs font-bold tabular-nums transition ${
                          isSelected
                            ? "border-[#f2b632] bg-[#f2b632] text-black shadow-[0_0_14px_rgba(242,182,50,0.3)]"
                            : "border-white/15 bg-black/70 text-zinc-200 hover:border-[#f2b632]/60 hover:text-white"
                        }`}
                      >
                        {slot.time}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {rescheduleError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" aria-hidden="true" />
                <span>{rescheduleError}</span>
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={closeRescheduleModal}
                disabled={rescheduling}
                className="min-h-[46px] flex-1 rounded-full border border-white/15 bg-black/70 px-4 text-xs font-semibold uppercase tracking-wider text-zinc-300 transition hover:border-white/30 hover:text-white disabled:opacity-50"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={handleConfirmReschedule}
                disabled={rescheduling || !rescheduleTime}
                className="mk-btn-gold min-h-[46px] flex-[1.4] inline-flex items-center justify-center gap-2 rounded-full px-4 text-xs font-bold uppercase tracking-wider disabled:opacity-50"
              >
                {rescheduling ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Reagendando...
                  </>
                ) : (
                  "Confirmar Novo Horário"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Avaliar Barbeiro */}
      {reviewTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              closeReviewModal();
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="mk-card-glass w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-[#f2b632]/30 p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f2b632]">
                  Avaliação do Atendimento
                </p>
                <h2 id="review-modal-title" className="mt-0.5 text-lg font-bold text-white">
                  Avaliar {reviewTarget.barberName ?? "Barbeiro"}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Fechar modal"
                onClick={closeReviewModal}
                disabled={submittingReview}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-50"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Appointment summary */}
            <div className="rounded-xl border border-white/10 bg-black/60 p-3.5 space-y-1.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 text-zinc-300 tabular-nums">
                <span className="text-zinc-400">Data:</span>
                <span className="font-semibold text-white">
                  {formatShopDateBR(reviewTarget.startAt)} às{" "}
                  {formatShopTimeBR(reviewTarget.startAt)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-zinc-300">
                <span className="text-zinc-400">Profissional:</span>
                <span className="font-medium text-zinc-200">
                  {reviewTarget.barberName ?? "Barbeiro"}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-zinc-300">
                <span className="text-zinc-400">Serviços:</span>
                <span className="text-right font-medium text-zinc-200">
                  {reviewTarget.services.map((s) => s.serviceName).join(", ")}
                </span>
              </div>
            </div>

            {/* Interactive 1-5 star selector */}
            <div className="space-y-2 text-center">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Sua nota
              </span>
              <div
                className="flex items-center justify-center gap-1.5"
                role="radiogroup"
                aria-label="Nota de 1 a 5 estrelas"
                onMouseLeave={() => setReviewHoverRating(null)}
              >
                {[1, 2, 3, 4, 5].map((star) => {
                  const activeValue = reviewHoverRating ?? reviewRating;
                  const isFilled = star <= activeValue;
                  const isSelected = reviewRating === star;
                  return (
                    <button
                      key={star}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      aria-label={RATING_LABELS[star]}
                      disabled={submittingReview}
                      onMouseEnter={() => setReviewHoverRating(star)}
                      onFocus={() => setReviewHoverRating(star)}
                      onBlur={() => setReviewHoverRating(null)}
                      onClick={() => {
                        setReviewRating(star);
                        setReviewError(null);
                      }}
                      className={`inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border transition ${
                        isFilled
                          ? "border-[#f2b632]/60 bg-[#f2b632]/15 text-[#f2b632] shadow-[0_0_16px_rgba(242,182,50,0.2)]"
                          : "border-white/10 bg-black/60 text-zinc-500 hover:border-[#f2b632]/40 hover:text-zinc-300"
                      } disabled:opacity-50`}
                    >
                      <Star
                        className={`h-6 w-6 transition-transform ${
                          isFilled ? "fill-[#f2b632] text-[#f2b632] scale-105" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
              <p className="text-xs font-semibold text-[#f2b632]">
                {RATING_LABELS[reviewHoverRating ?? reviewRating] ?? ""}
              </p>
            </div>

            {/* Optional comment */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="review-comment-input"
                  className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400"
                >
                  Comentário (opcional)
                </label>
                <span className="text-[11px] tabular-nums text-zinc-500">
                  {reviewComment.length}/300
                </span>
              </div>
              <textarea
                id="review-comment-input"
                rows={3}
                maxLength={300}
                disabled={submittingReview}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Conte como foi o atendimento (opcional)..."
                className="w-full resize-none rounded-xl border border-white/15 bg-black/80 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#f2b632]/60 focus:outline-none disabled:opacity-50"
              />
            </div>

            {reviewError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" aria-hidden="true" />
                <span>{reviewError}</span>
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={closeReviewModal}
                disabled={submittingReview}
                className="min-h-[46px] flex-1 rounded-full border border-white/15 bg-black/70 px-4 text-xs font-semibold uppercase tracking-wider text-zinc-300 transition hover:border-white/30 hover:text-white disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSubmitReview}
                disabled={submittingReview || reviewRating < 1 || reviewRating > 5}
                className="mk-btn-gold min-h-[46px] flex-[1.4] inline-flex items-center justify-center gap-2 rounded-full px-4 text-xs font-bold uppercase tracking-wider disabled:opacity-50"
              >
                {submittingReview ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Enviando...
                  </>
                ) : (
                  "Enviar Avaliação"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
