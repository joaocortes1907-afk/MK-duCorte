"use client";

import { useState, useEffect, useCallback } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Ban,
  AlertTriangle,
  CheckCircle2,
  Play,
  XCircle,
  MessageCircle,
  Clock,
  Phone,
  Trash2,
  Loader2,
  X,
  CreditCard,
  ShieldAlert,
} from "lucide-react";
import {
  CANCEL_REASONS,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
  STATUS_LABELS,
  type AppointmentStatus,
  type PaymentMethod,
} from "@/domain/types";
import { maskBrPhoneInput, formatBrPhone } from "@/domain/phone";
import {
  formatCurrencyBRL,
  formatDurationMin,
  formatShopDateBR,
  formatShopTimeBR,
  buildWhatsAppUrl,
} from "@/lib/format";
import { addDaysToDateString } from "@/lib/timezone";

interface ServiceItem {
  id: string;
  name: string;
  priceCents: number;
  durationMin: number;
}

interface AgendaAppointment {
  id: string;
  bookingCode: string;
  clientName: string;
  clientPhone: string;
  startAt: string;
  endAt: string;
  totalCents: number;
  totalDurationMin: number;
  status: AppointmentStatus;
  paymentMethod: PaymentMethod | null;
  cancelReason: string | null;
  source: string;
  services: Array<{
    id: string;
    serviceId: string | null;
    serviceName: string;
    priceCents: number;
    durationMin: number;
  }>;
}

interface AgendaTimeBlock {
  id: string;
  startAt: string;
  endAt: string;
  reason: string;
}

function StatusPill({ status }: { status: AppointmentStatus }) {
  const map: Record<AppointmentStatus, string> = {
    CONFIRMED: "bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/30",
    IN_CHAIR: "bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30",
    COMPLETED: "bg-[#8B5CF6]/15 text-[#A78BFA] border-[#8B5CF6]/30",
    CANCELLED_CLIENT: "bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30",
    CANCELLED_BARBER: "bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30",
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${map[status]}`}>
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function AgendaClient({ initialDate }: { initialDate: string }) {
  const [view, setView] = useState<"day" | "week">("day");
  const [date, setDate] = useState(initialDate);
  const [rangeInfo, setRangeInfo] = useState({ startDate: initialDate, endDate: initialDate });
  const [isEmergencyClosed, setIsEmergencyClosed] = useState(false);
  const [emergencyReason, setEmergencyReason] = useState<string | null>(null);
  const [appointments, setAppointments] = useState<AgendaAppointment[]>([]);
  const [timeBlocks, setTimeBlocks] = useState<AgendaTimeBlock[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Modals
  const [showWalkIn, setShowWalkIn] = useState(false);
  const [walkInName, setWalkInName] = useState("");
  const [walkInPhone, setWalkInPhone] = useState("");
  const [walkInDate, setWalkInDate] = useState(initialDate);
  const [walkInTime, setWalkInTime] = useState("10:00");
  const [walkInServices, setWalkInServices] = useState<string[]>([]);
  const [walkInOverlapWarning, setWalkInOverlapWarning] = useState(false);
  const [walkInError, setWalkInError] = useState<string | null>(null);
  const [walkInSaving, setWalkInSaving] = useState(false);

  const [showBlockModal, setShowBlockModal] = useState(false);
  const [blockDate, setBlockDate] = useState(initialDate);
  const [blockStart, setBlockStart] = useState("12:00");
  const [blockEnd, setBlockEnd] = useState("13:00");
  const [blockReason, setBlockReason] = useState("Almoço");
  const [blockError, setBlockError] = useState<string | null>(null);
  const [blockSaving, setBlockSaving] = useState(false);

  const [checkoutTarget, setCheckoutTarget] = useState<AgendaAppointment | null>(null);
  const [checkoutServiceIds, setCheckoutServiceIds] = useState<string[]>([]);
  const [checkoutPayment, setCheckoutPayment] = useState<PaymentMethod>("PIX");
  const [checkoutSaving, setCheckoutSaving] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const [cancelTarget, setCancelTarget] = useState<AgendaAppointment | null>(null);
  const [cancelReason, setCancelReason] = useState<string>(CANCEL_REASONS[0]);
  const [cancelNotes, setCancelNotes] = useState("");
  const [keepTimeBlocked, setKeepTimeBlocked] = useState(false);
  const [cancelSaving, setCancelSaving] = useState(false);
  const [cancelResultWhatsApp, setCancelResultWhatsApp] = useState<{
    url: string;
    message: string;
    clientName: string;
  } | null>(null);

  const [showEmergencyModal, setShowEmergencyModal] = useState(false);
  const [emergencyInputReason, setEmergencyInputReason] = useState("");
  const [emergencySaving, setEmergencySaving] = useState(false);

  const loadAgenda = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/agenda?view=${view}&date=${date}`);
      const data = await res.json();
      if (res.ok) {
        setAppointments(data.appointments ?? []);
        setTimeBlocks(data.timeBlocks ?? []);
        setServices(data.services ?? []);
        setIsEmergencyClosed(Boolean(data.isEmergencyClosed));
        setEmergencyReason(data.emergencyReason ?? null);
        setRangeInfo({ startDate: data.startDate, endDate: data.endDate });
      }
    } finally {
      setLoading(false);
    }
  }, [view, date]);

  useEffect(() => {
    loadAgenda();
  }, [loadAgenda]);

  const navigate = (dir: -1 | 1) => {
    setDate((prev) => addDaysToDateString(prev, view === "week" ? dir * 7 : dir));
  };

  const handleStatusChange = async (id: string, status: "IN_CHAIR" | "CONFIRMED") => {
    const res = await fetch(`/api/admin/appointments/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      loadAgenda();
    }
  };

  const handleOpenCheckout = (appt: AgendaAppointment) => {
    setCheckoutTarget(appt);
    const ids = appt.services.map((s) => s.serviceId).filter((id): id is string => Boolean(id));
    setCheckoutServiceIds(ids.length > 0 ? ids : services[0] ? [services[0].id] : []);
    setCheckoutPayment("PIX");
    setCheckoutError(null);
  };

  const handleConfirmCheckout = async () => {
    if (!checkoutTarget) return;
    setCheckoutSaving(true);
    setCheckoutError(null);
    try {
      const res = await fetch(`/api/admin/appointments/${checkoutTarget.id}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceIds: checkoutServiceIds,
          paymentMethod: checkoutPayment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCheckoutError(data.error ?? "Erro ao fechar comanda.");
        return;
      }
      setCheckoutTarget(null);
      loadAgenda();
    } finally {
      setCheckoutSaving(false);
    }
  };

  const handleWalkInSubmit = async (e: React.FormEvent, allowOverlap = false) => {
    e.preventDefault();
    setWalkInSaving(true);
    setWalkInError(null);
    try {
      const res = await fetch("/api/admin/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceIds: walkInServices,
          date: walkInDate,
          time: walkInTime,
          clientName: walkInName,
          clientPhone: walkInPhone,
          allowOverlap,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409 && data.conflict) {
          setWalkInOverlapWarning(true);
        }
        setWalkInError(data.error ?? "Erro ao criar encaixe.");
        return;
      }
      setShowWalkIn(false);
      setWalkInName("");
      setWalkInPhone("");
      setWalkInServices([]);
      setWalkInOverlapWarning(false);
      loadAgenda();
    } finally {
      setWalkInSaving(false);
    }
  };

  const handleBlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBlockSaving(true);
    setBlockError(null);
    try {
      const res = await fetch("/api/admin/time-blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: blockDate,
          startTime: blockStart,
          endTime: blockEnd,
          reason: blockReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBlockError(data.error ?? "Erro ao bloquear horário.");
        return;
      }
      setShowBlockModal(false);
      loadAgenda();
    } finally {
      setBlockSaving(false);
    }
  };

  const handleDeleteBlock = async (id: string) => {
    const res = await fetch(`/api/admin/time-blocks/${id}`, { method: "DELETE" });
    if (res.ok) loadAgenda();
  };

  const handleConfirmBarberCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setCancelSaving(true);
    try {
      const res = await fetch(`/api/admin/appointments/${cancelTarget.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: cancelReason,
          notes: cancelNotes,
          keepTimeBlocked,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setCancelResultWhatsApp({
          url: data.whatsappUrl,
          message: data.whatsappMessage,
          clientName: cancelTarget.clientName,
        });
        loadAgenda();
      }
    } finally {
      setCancelSaving(false);
    }
  };

  const handleToggleEmergency = async (nextClosed: boolean, reason?: string) => {
    setEmergencySaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isEmergencyClosed: nextClosed,
          emergencyReason: nextClosed ? reason ?? "" : null,
        }),
      });
      if (res.ok) {
        setIsEmergencyClosed(nextClosed);
        setEmergencyReason(nextClosed ? reason ?? null : null);
        setShowEmergencyModal(false);
        setEmergencyInputReason("");
      }
    } finally {
      setEmergencySaving(false);
    }
  };

  const filteredAppointments =
    statusFilter === "ALL"
      ? appointments
      : appointments.filter((a) => a.status === statusFilter);

  const checkoutTotalCents = services
    .filter((s) => checkoutServiceIds.includes(s.id))
    .reduce((acc, s) => acc + s.priceCents, 0);

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Agenda</h1>
          <p className="text-xs text-zinc-400">
            Gerencie atendimentos, encaixes, bloqueios e fechamentos de comanda.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setWalkInDate(date);
              setWalkInOverlapWarning(false);
              setWalkInError(null);
              setShowWalkIn(true);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#E5A93B] px-4 text-sm font-bold text-[#09090B] hover:bg-[#D4982C]"
          >
            <Plus className="h-4 w-4" />
            Novo Encaixe
          </button>
          <button
            type="button"
            onClick={() => {
              setBlockDate(date);
              setBlockError(null);
              setShowBlockModal(true);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#27272F] bg-[#141418] px-3.5 text-sm font-semibold text-zinc-200 hover:border-zinc-500"
          >
            <Ban className="h-4 w-4 text-[#F59E0B]" />
            Bloquear Horário
          </button>
          <button
            type="button"
            onClick={() => {
              if (isEmergencyClosed) {
                handleToggleEmergency(false);
              } else {
                setShowEmergencyModal(true);
              }
            }}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-sm font-semibold transition ${
              isEmergencyClosed
                ? "border-[#22C55E]/40 bg-[#22C55E]/15 text-[#22C55E] hover:bg-[#22C55E]/25"
                : "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444] hover:bg-[#EF4444]/20"
            }`}
          >
            <ShieldAlert className="h-4 w-4" />
            {isEmergencyClosed ? "Reabrir Barbearia" : "Fechar por Imprevisto"}
          </button>
        </div>
      </div>

      {/* Emergency Active Banner */}
      {isEmergencyClosed && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-sm text-red-200">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#EF4444]" />
            <div>
              <p className="font-bold text-red-100">Modo Emergência Ativo — Novos agendamentos bloqueados</p>
              {emergencyReason && <p className="text-xs text-red-200/80">Motivo: {emergencyReason}</p>}
            </div>
          </div>
          <button
            type="button"
            disabled={emergencySaving}
            onClick={() => handleToggleEmergency(false)}
            className="min-h-[40px] rounded-xl bg-[#22C55E] px-4 text-xs font-bold text-[#09090B]"
          >
            Reabrir Agora
          </button>
        </div>
      )}

      {/* Navigation & Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#27272F] bg-[#141418] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#27272F] bg-[#09090B] p-1">
            {(["day", "week"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={`min-h-[36px] rounded-lg px-3.5 text-xs font-bold transition ${
                  view === v ? "bg-[#E5A93B] text-[#09090B]" : "text-zinc-400 hover:text-white"
                }`}
              >
                {v === "day" ? "Dia" : "Semana"}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#27272F] bg-[#09090B] text-zinc-300 hover:border-zinc-500"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setDate(initialDate)}
              className="min-h-[40px] rounded-xl border border-[#27272F] bg-[#09090B] px-3 text-xs font-semibold text-zinc-200 hover:border-[#E5A93B]/60"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => navigate(1)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#27272F] bg-[#09090B] text-zinc-300 hover:border-zinc-500"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-[#E5A93B]">
            {view === "day"
              ? date.split("-").reverse().join("/")
              : `${rangeInfo.startDate.split("-").reverse().join("/")} – ${rangeInfo.endDate.split("-").reverse().join("/")}`}
          </span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-[40px] rounded-xl border border-[#27272F] bg-[#09090B] px-3 text-xs font-medium text-zinc-200 focus:border-[#E5A93B] focus:outline-none"
          >
            <option value="ALL">Todos os status</option>
            <option value="CONFIRMED">Confirmados</option>
            <option value="IN_CHAIR">Na cadeira</option>
            <option value="COMPLETED">Concluídos</option>
            <option value="CANCELLED_CLIENT">Cancelados (cliente)</option>
            <option value="CANCELLED_BARBER">Cancelados (imprevisto)</option>
          </select>
        </div>
      </div>

      {/* Time Blocks List */}
      {timeBlocks.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
            Bloqueios de Horário ({timeBlocks.length})
          </h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {timeBlocks.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-semibold text-amber-200">{b.reason}</p>
                  <p className="text-xs text-amber-200/70">
                    {formatShopDateBR(b.startAt)} · {formatShopTimeBR(b.startAt)} às{" "}
                    {formatShopTimeBR(b.endAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteBlock(b.id)}
                  title="Remover bloqueio"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#F59E0B]/30 text-amber-200 hover:bg-[#F59E0B]/20"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Appointments Timeline */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#27272F] bg-[#141418] py-16 text-sm text-zinc-400">
          <Loader2 className="h-5 w-5 animate-spin text-[#E5A93B]" />
          Carregando agenda...
        </div>
      ) : filteredAppointments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#27272F] bg-[#141418]/60 p-12 text-center space-y-1">
          <p className="font-semibold text-zinc-200">Nenhum agendamento neste período</p>
          <p className="text-xs text-zinc-500">
            Use &ldquo;Novo Encaixe&rdquo; para adicionar um cliente presencial ou navegue pelos dias.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredAppointments.map((appt) => (
            <article
              key={appt.id}
              className="rounded-2xl border border-[#27272F] bg-[#141418] p-4 sm:p-5 space-y-3.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex flex-col items-center justify-center rounded-xl border border-[#27272F] bg-[#09090B] px-3 py-2 min-w-[74px]">
                    <span className="text-base font-extrabold text-[#E5A93B]">
                      {formatShopTimeBR(appt.startAt)}
                    </span>
                    <span className="text-[10px] text-zinc-500">
                      {view === "week"
                        ? formatShopDateBR(appt.startAt).slice(0, 5)
                        : formatDurationMin(appt.totalDurationMin)}
                    </span>
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-white text-base">{appt.clientName}</h3>
                      <StatusPill status={appt.status} />
                      <span className="font-mono text-[11px] text-zinc-500">{appt.bookingCode}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5 text-zinc-500" />
                        {formatBrPhone(appt.clientPhone)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-zinc-500" />
                        {formatShopTimeBR(appt.startAt)} – {formatShopTimeBR(appt.endAt)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-zinc-300">
                      {appt.services.map((s) => s.serviceName).join(" + ")}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <p className="text-lg font-extrabold text-[#E5A93B]">
                    {formatCurrencyBRL(appt.totalCents)}
                  </p>
                  {appt.paymentMethod && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#22C55E]">
                      <CreditCard className="h-3 w-3" />
                      {PAYMENT_METHOD_LABELS[appt.paymentMethod]}
                    </span>
                  )}
                </div>
              </div>

              {appt.cancelReason && (
                <p className="rounded-lg bg-[#EF4444]/10 px-3 py-2 text-xs text-red-200">
                  Motivo: {appt.cancelReason}
                </p>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2 border-t border-[#27272F] pt-3">
                {appt.status === "CONFIRMED" && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange(appt.id, "IN_CHAIR")}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-3.5 text-xs font-bold text-[#F59E0B] hover:bg-[#F59E0B]/25"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Na Cadeira
                  </button>
                )}

                {(appt.status === "CONFIRMED" || appt.status === "IN_CHAIR") && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleOpenCheckout(appt)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#22C55E] px-3.5 text-xs font-bold text-[#09090B] hover:bg-[#16A34A]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Fechar Comanda
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCancelTarget(appt);
                        setCancelReason(CANCEL_REASONS[0]);
                        setCancelNotes("");
                        setKeepTimeBlocked(false);
                        setCancelResultWhatsApp(null);
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 text-xs font-semibold text-[#EF4444] hover:bg-[#EF4444]/20"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancelar por Imprevisto
                    </button>
                  </>
                )}

                <a
                  href={buildWhatsAppUrl(
                    appt.clientPhone,
                    `Olá ${appt.clientName}, aqui é da Barbearia MK duCorte sobre seu horário de ${formatShopDateBR(appt.startAt)} às ${formatShopTimeBR(appt.startAt)}.`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#27272F] bg-[#09090B] px-3 text-xs font-semibold text-zinc-300 hover:border-[#22C55E]/50 hover:text-[#22C55E]"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* MODAL: Novo Encaixe */}
      {showWalkIn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[#27272F] bg-[#141418] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Novo Encaixe Manual</h2>
              <button type="button" onClick={() => setShowWalkIn(false)} className="text-zinc-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {walkInError && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200 space-y-2">
                <p>{walkInError}</p>
                {walkInOverlapWarning && (
                  <button
                    type="button"
                    disabled={walkInSaving}
                    onClick={(e) => handleWalkInSubmit(e, true)}
                    className="rounded-lg bg-[#F59E0B] px-3 py-1.5 text-xs font-bold text-[#09090B]"
                  >
                    Confirmar Encaixe Mesmo Assim
                  </button>
                )}
              </div>
            )}

            <form onSubmit={(e) => handleWalkInSubmit(e, false)} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Data</label>
                  <input
                    type="date"
                    required
                    value={walkInDate}
                    onChange={(e) => setWalkInDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#27272F] bg-[#09090B] px-3 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Horário</label>
                  <input
                    type="time"
                    required
                    value={walkInTime}
                    onChange={(e) => setWalkInTime(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#27272F] bg-[#09090B] px-3 text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-zinc-400">Nome do Cliente</label>
                <input
                  type="text"
                  required
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  placeholder="Ex: Carlos Eduardo"
                  className="w-full min-h-[44px] rounded-xl border border-[#27272F] bg-[#09090B] px-3 text-sm text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-zinc-400">WhatsApp</label>
                <input
                  type="tel"
                  required
                  value={walkInPhone}
                  onChange={(e) => setWalkInPhone(maskBrPhoneInput(e.target.value))}
                  placeholder="(63) 99999-9999"
                  className="w-full min-h-[44px] rounded-xl border border-[#27272F] bg-[#09090B] px-3 text-sm text-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs text-zinc-400">Serviços</label>
                <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-[#27272F] bg-[#09090B] p-2.5">
                  {services.map((s) => {
                    const checked = walkInServices.includes(s.id);
                    return (
                      <label
                        key={s.id}
                        className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-xs hover:bg-[#141418]"
                      >
                        <span className="flex items-center gap-2 text-zinc-200">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setWalkInServices((prev) =>
                                checked ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                              )
                            }
                            className="accent-[#E5A93B]"
                          />
                          {s.name} ({s.durationMin}m)
                        </span>
                        <span className="font-semibold text-[#E5A93B]">
                          {formatCurrencyBRL(s.priceCents)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={walkInSaving || walkInServices.length === 0}
                className="w-full min-h-[46px] rounded-xl bg-[#E5A93B] text-sm font-bold text-[#09090B] hover:bg-[#D4982C] disabled:opacity-50"
              >
                {walkInSaving ? "Salvando..." : "Salvar Encaixe"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Bloquear Horário */}
      {showBlockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#27272F] bg-[#141418] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Bloquear Horário</h2>
              <button type="button" onClick={() => setShowBlockModal(false)} className="text-zinc-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            {blockError && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200">
                {blockError}
              </div>
            )}
            <form onSubmit={handleBlockSubmit} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Data</label>
                <input
                  type="date"
                  required
                  value={blockDate}
                  onChange={(e) => setBlockDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#27272F] bg-[#09090B] px-3 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Início</label>
                  <input
                    type="time"
                    required
                    value={blockStart}
                    onChange={(e) => setBlockStart(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#27272F] bg-[#09090B] px-3 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Fim</label>
                  <input
                    type="time"
                    required
                    value={blockEnd}
                    onChange={(e) => setBlockEnd(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#27272F] bg-[#09090B] px-3 text-sm text-white"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Motivo</label>
                <input
                  type="text"
                  required
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  placeholder="Ex: Almoço, Folga, Compromisso"
                  className="w-full min-h-[44px] rounded-xl border border-[#27272F] bg-[#09090B] px-3 text-sm text-white"
                />
              </div>
              <button
                type="submit"
                disabled={blockSaving}
                className="w-full min-h-[46px] rounded-xl bg-[#F59E0B] text-sm font-bold text-[#09090B] hover:bg-amber-400 disabled:opacity-50"
              >
                {blockSaving ? "Bloqueando..." : "Confirmar Bloqueio"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Fechamento de Comanda (Checkout) */}
      {checkoutTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[#27272F] bg-[#141418] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">Fechar Comanda</h2>
                <p className="text-xs text-zinc-400">
                  {checkoutTarget.clientName} · {checkoutTarget.bookingCode}
                </p>
              </div>
              <button type="button" onClick={() => setCheckoutTarget(null)} className="text-zinc-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {checkoutError && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200">
                {checkoutError}
              </div>
            )}

            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Conferir / Ajustar Serviços
              </p>
              <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-[#27272F] bg-[#09090B] p-2.5">
                {services.map((s) => {
                  const checked = checkoutServiceIds.includes(s.id);
                  return (
                    <label
                      key={s.id}
                      className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-2 text-xs hover:bg-[#141418]"
                    >
                      <span className="flex items-center gap-2 text-zinc-200">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setCheckoutServiceIds((prev) =>
                              checked ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                            )
                          }
                          className="accent-[#E5A93B]"
                        />
                        {s.name}
                      </span>
                      <span className="font-semibold text-[#E5A93B]">
                        {formatCurrencyBRL(s.priceCents)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Método de Pagamento (Obrigatório)
              </p>
              <div className="grid grid-cols-2 gap-2">
                {PAYMENT_METHODS.map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setCheckoutPayment(method)}
                    className={`min-h-[44px] rounded-xl border px-3 text-xs font-bold transition ${
                      checkoutPayment === method
                        ? "border-[#E5A93B] bg-[#E5A93B]/15 text-[#E5A93B]"
                        : "border-[#27272F] bg-[#09090B] text-zinc-300"
                    }`}
                  >
                    {PAYMENT_METHOD_LABELS[method]}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[#27272F] bg-[#09090B] p-4">
              <span className="text-sm font-semibold text-zinc-300">Total a Receber</span>
              <span className="text-xl font-extrabold text-[#22C55E]">
                {formatCurrencyBRL(checkoutTotalCents)}
              </span>
            </div>

            <button
              type="button"
              disabled={checkoutSaving || checkoutServiceIds.length === 0}
              onClick={handleConfirmCheckout}
              className="w-full min-h-[48px] rounded-xl bg-[#22C55E] text-sm font-extrabold text-[#09090B] hover:bg-[#16A34A] disabled:opacity-50"
            >
              {checkoutSaving ? "Finalizando..." : "Confirmar Pagamento e Concluir"}
            </button>
          </div>
        </div>
      )}

      {/* MODAL: Cancelamento por Imprevisto */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#27272F] bg-[#141418] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Cancelar por Imprevisto</h2>
              <button
                type="button"
                onClick={() => {
                  setCancelTarget(null);
                  setCancelResultWhatsApp(null);
                }}
                className="text-zinc-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {cancelResultWhatsApp ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-[#22C55E]/30 bg-[#22C55E]/10 p-3.5 text-sm text-green-200">
                  Agendamento de <strong>{cancelResultWhatsApp.clientName}</strong> cancelado. Envie
                  a mensagem pronta abaixo pelo WhatsApp:
                </div>
                <p className="rounded-xl border border-[#27272F] bg-[#09090B] p-3 text-xs text-zinc-300 leading-relaxed">
                  {cancelResultWhatsApp.message}
                </p>
                <a
                  href={cancelResultWhatsApp.url}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#22C55E] px-4 text-sm font-bold text-[#09090B] hover:bg-[#16A34A]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Avisar Cliente no WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setCancelTarget(null);
                    setCancelResultWhatsApp(null);
                  }}
                  className="w-full min-h-[42px] text-xs font-semibold text-zinc-400 hover:text-white"
                >
                  Fechar
                </button>
              </div>
            ) : (
              <form onSubmit={handleConfirmBarberCancel} className="space-y-3.5">
                <p className="text-xs text-zinc-400">
                  Cliente: <strong className="text-white">{cancelTarget.clientName}</strong> ·{" "}
                  {formatShopDateBR(cancelTarget.startAt)} às {formatShopTimeBR(cancelTarget.startAt)}
                </p>

                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Motivo (obrigatório)</label>
                  <select
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#27272F] bg-[#09090B] px-3 text-sm text-white"
                  >
                    {CANCEL_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Observação (opcional)</label>
                  <textarea
                    rows={2}
                    value={cancelNotes}
                    onChange={(e) => setCancelNotes(e.target.value)}
                    placeholder="Ex: Voltamos amanhã normalmente."
                    className="w-full rounded-xl border border-[#27272F] bg-[#09090B] p-3 text-sm text-white"
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#27272F] bg-[#09090B] p-3 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={keepTimeBlocked}
                    onChange={(e) => setKeepTimeBlocked(e.target.checked)}
                    className="accent-[#E5A93B]"
                  />
                  Manter este horário bloqueado na agenda (não liberar para outros clientes)
                </label>

                <button
                  type="submit"
                  disabled={cancelSaving}
                  className="w-full min-h-[46px] rounded-xl bg-[#EF4444] text-sm font-bold text-white hover:bg-red-600 disabled:opacity-50"
                >
                  {cancelSaving ? "Cancelando..." : "Confirmar Cancelamento e Gerar WhatsApp"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Fechar Barbearia por Imprevisto */}
      {showEmergencyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#EF4444]/40 bg-[#141418] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Fechar Barbearia por Imprevisto</h2>
              <button type="button" onClick={() => setShowEmergencyModal(false)} className="text-zinc-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-zinc-400">
              Isso bloqueia instantaneamente novos agendamentos no site e na API, mantendo os
              agendamentos existentes acessíveis aqui no painel.
            </p>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Motivo exibido aos clientes (opcional)</label>
              <input
                type="text"
                value={emergencyInputReason}
                onChange={(e) => setEmergencyInputReason(e.target.value)}
                placeholder="Ex: Falta de energia na quadra. Voltamos amanhã!"
                className="w-full min-h-[44px] rounded-xl border border-[#27272F] bg-[#09090B] px-3 text-sm text-white"
              />
            </div>
            <button
              type="button"
              disabled={emergencySaving}
              onClick={() => handleToggleEmergency(true, emergencyInputReason)}
              className="w-full min-h-[46px] rounded-xl bg-[#EF4444] text-sm font-bold text-white hover:bg-red-600 disabled:opacity-50"
            >
              {emergencySaving ? "Ativando..." : "Ativar Fechamento de Emergência"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
