"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Star,
  MapPin,
  Clock,
  Phone,
  Search,
  Check,
  Calendar,
  ChevronRight,
  ChevronLeft,
  ShieldCheck,
  Wifi,
  Car,
  Accessibility,
  Baby,
  CreditCard,
  AlertTriangle,
  Scissors,
  ExternalLink,
  MessageCircle,
  Lock,
  CalendarCheck,
  Loader2,
  User,
} from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { DAY_NAMES_PT, DAY_SHORT_PT } from "@/domain/types";
import { maskBrPhoneInput, formatBrPhone } from "@/domain/phone";
import {
  formatCurrencyBRL,
  formatDurationMin,
  formatShopDateBR,
  formatShopTimeBR,
  buildWhatsAppUrl,
} from "@/lib/format";
import { addDaysToDateString, getDayOfWeek } from "@/lib/timezone";
import { saveStoredBooking } from "@/lib/client-storage";

export interface PublicShopData {
  id: string;
  name: string;
  rating: number;
  address: string;
  mapsUrl: string;
  phone: string;
  timezone: string;
  minCancelNoticeMin: number;
  isEmergencyClosed: boolean;
  emergencyReason: string | null;
  paymentMethodsList: string[];
  amenitiesList: string[];
}

export interface PublicBusinessHour {
  dayOfWeek: number;
  isOpen: boolean;
  openTime: string;
  lunchStart: string | null;
  lunchEnd: string | null;
  closeTime: string;
}

export interface PublicService {
  id: string;
  name: string;
  priceCents: number;
  durationMin: number;
  sortOrder: number;
}

interface SlotItem {
  time: string;
  startAt: string;
  endAt: string;
}

interface ConfirmedBooking {
  bookingCode: string;
  clientName: string;
  clientPhone: string;
  startAt: string;
  endAt: string;
  totalCents: number;
  totalDurationMin: number;
  services: Array<{ id: string; serviceName: string; priceCents: number; durationMin: number }>;
}

interface BookingClientProps {
  shop: PublicShopData;
  businessHours: PublicBusinessHour[];
  services: PublicService[];
  todayDateStr: string;
  initialClient?: { name: string; phone: string } | null;
}

function AmenityIcon({ label }: { label: string }) {
  const lower = label.toLowerCase();
  if (lower.includes("wi-fi") || lower.includes("wifi"))
    return <Wifi className="h-3.5 w-3.5 text-zinc-400" />;
  if (lower.includes("estacionamento"))
    return <Car className="h-3.5 w-3.5 text-zinc-400" />;
  if (lower.includes("acessibilidade"))
    return <Accessibility className="h-3.5 w-3.5 text-zinc-400" />;
  if (lower.includes("criança"))
    return <Baby className="h-3.5 w-3.5 text-zinc-400" />;
  return <Check className="h-3.5 w-3.5 text-zinc-400" />;
}

export function BookingClient({
  shop,
  businessHours,
  services,
  todayDateStr,
  initialClient = null,
}: BookingClientProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"default" | "name" | "price_asc" | "price_desc">("default");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [selectedDate, setSelectedDate] = useState<string>(todayDateStr);
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);

  const [clientName, setClientName] = useState(initialClient?.name ?? "");
  const [clientPhone, setClientPhone] = useState(
    initialClient?.phone ? formatBrPhone(initialClient.phone) : ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<ConfirmedBooking | null>(null);

  const hoursByDay = useMemo(() => {
    const map = new Map<number, PublicBusinessHour>();
    for (const h of businessHours) map.set(h.dayOfWeek, h);
    return map;
  }, [businessHours]);

  // 30 days ahead options
  const dateOptions = useMemo(() => {
    const list: Array<{
      dateStr: string;
      dayShort: string;
      dayNum: string;
      monthShort: string;
      isOpen: boolean;
    }> = [];
    const months = [
      "Jan",
      "Fev",
      "Mar",
      "Abr",
      "Mai",
      "Jun",
      "Jul",
      "Ago",
      "Set",
      "Out",
      "Nov",
      "Dez",
    ];
    for (let i = 0; i <= 30; i++) {
      const dateStr = addDaysToDateString(todayDateStr, i);
      const dow = getDayOfWeek(dateStr);
      const [, m, d] = dateStr.split("-");
      const isOpen = hoursByDay.get(dow)?.isOpen ?? false;
      list.push({
        dateStr,
        dayShort: i === 0 ? "Hoje" : i === 1 ? "Amanhã" : DAY_SHORT_PT[dow],
        dayNum: d,
        monthShort: months[Number(m) - 1] ?? "",
        isOpen,
      });
    }
    return list;
  }, [todayDateStr, hoursByDay]);

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = services.filter((s) => s.name.toLowerCase().includes(q));
    if (sortBy === "name") return [...list].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    if (sortBy === "price_asc") return [...list].sort((a, b) => a.priceCents - b.priceCents);
    if (sortBy === "price_desc") return [...list].sort((a, b) => b.priceCents - a.priceCents);
    return list;
  }, [services, search, sortBy]);

  const selectedServices = useMemo(
    () => services.filter((s) => selectedIds.includes(s.id)),
    [services, selectedIds]
  );

  const totalCents = useMemo(
    () => selectedServices.reduce((acc, s) => acc + s.priceCents, 0),
    [selectedServices]
  );

  const totalDurationMin = useMemo(
    () => selectedServices.reduce((acc, s) => acc + s.durationMin, 0),
    [selectedServices]
  );

  const toggleService = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const fetchSlots = useCallback(async (dateStr: string, durationMin: number) => {
    if (durationMin <= 0) return;
    setLoadingSlots(true);
    setSlotsError(null);
    setSelectedTime(null);
    try {
      const res = await fetch(
        `/api/availability?date=${encodeURIComponent(dateStr)}&durationMin=${durationMin}`
      );
      const data = await res.json();
      if (!res.ok) {
        setSlotsError(data.error ?? "Erro ao buscar horários.");
        setSlots([]);
      } else {
        setSlots(data.slots ?? []);
      }
    } catch {
      setSlotsError("Não foi possível conectar ao servidor.");
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }, []);

  useEffect(() => {
    if (step === 2 && totalDurationMin > 0 && !shop.isEmergencyClosed) {
      fetchSlots(selectedDate, totalDurationMin);
    }
  }, [step, selectedDate, totalDurationMin, shop.isEmergencyClosed, fetchSlots]);

  const handleGoToStep2 = () => {
    if (selectedIds.length === 0) return;
    const todayOption = dateOptions.find((d) => d.dateStr === selectedDate);
    if (todayOption && !todayOption.isOpen) {
      const firstOpen = dateOptions.find((d) => d.isOpen);
      if (firstOpen) setSelectedDate(firstOpen.dateStr);
    }
    setStep(2);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTime || selectedIds.length === 0) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceIds: selectedIds,
          date: selectedDate,
          time: selectedTime,
          clientName,
          clientPhone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error ?? "Não foi possível confirmar o agendamento.");
        if (res.status === 409) {
          setStep(2);
          fetchSlots(selectedDate, totalDurationMin);
        }
        return;
      }

      const appt: ConfirmedBooking = data.appointment;
      saveStoredBooking({ bookingCode: appt.bookingCode, phone: appt.clientPhone });
      setConfirmed(appt);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setSubmitError("Erro de conexão. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  const resetFlow = () => {
    setConfirmed(null);
    setSelectedIds([]);
    setSelectedTime(null);
    setClientName(initialClient?.name ?? "");
    setClientPhone(initialClient?.phone ? formatBrPhone(initialClient.phone) : "");
    setSubmitError(null);
    setStep(1);
  };

  const shopWhatsAppUrl = buildWhatsAppUrl(
    shop.phone,
    "Olá! Gostaria de falar com a Barbearia MK duCorte."
  );

  return (
    <div className="relative min-h-screen bg-[#070708] pb-28 lg:pb-12">
      {/* Fixed Subtle Brand Watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center overflow-hidden"
      >
        <img
          src="/logo-mk.jpg"
          alt=""
          className="h-[340px] w-[340px] select-none object-contain opacity-[0.08] mix-blend-lighten blur-[0.4px] sm:h-[480px] sm:w-[480px]"
        />
      </div>
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#242428] bg-[#070708]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-3 sm:px-4 sm:py-3.5">
          <Link href="/" onClick={confirmed ? resetFlow : undefined} className="shrink-0">
            <BrandMark size="sm" subtitle="Palmas/TO" />
          </Link>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Link
              href="/meus-agendamentos"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#242428] bg-[#111113] px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-zinc-200 transition hover:border-[#3A3A42] hover:text-white"
            >
              <CalendarCheck className="h-4 w-4 shrink-0 text-zinc-300" />
              <span className="hidden sm:inline">Meus Agendamentos</span>
              <span className="sm:hidden">Agenda</span>
            </Link>
            <Link
              href="/perfil"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#242428] bg-[#111113] px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-medium text-zinc-200 transition hover:border-[#3A3A42] hover:text-white"
            >
              <User className="h-4 w-4 shrink-0 text-zinc-300" />
              <span>Perfil</span>
            </Link>
            <Link
              href="/admin"
              title="Painel do Barbeiro"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#242428] bg-[#111113] px-2.5 sm:px-3 py-2 text-xs font-medium text-zinc-400 transition hover:border-[#3A3A42] hover:text-zinc-200"
            >
              <Lock className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden md:inline">Painel</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Emergency Banner */}
      {shop.isEmergencyClosed && (
        <div className="border-b border-[#EF4444]/30 bg-[#EF4444]/10">
          <div className="mx-auto flex max-w-6xl items-start gap-3 px-4 py-3.5 text-sm text-red-200">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#EF4444]" />
            <div>
              <p className="font-semibold text-red-100">
                Barbearia fechada temporariamente por imprevisto
              </p>
              <p className="mt-0.5 text-red-200/80">
                {shop.emergencyReason ||
                  "Novos agendamentos estão pausados no momento. Fale conosco pelo WhatsApp para mais informações."}
              </p>
            </div>
          </div>
        </div>
      )}

      <main className="relative z-10 mx-auto max-w-6xl px-4 pt-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT / MAIN COLUMN: Booking Flow */}
          <div className="lg:col-span-8 space-y-6">
            {/* Hero Brand Card */}
            <section className="rounded-2xl border border-[#242428] bg-[#111113]/75 p-5 sm:p-6">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-4">
                  <div className="h-16 w-16 sm:h-20 sm:w-20 shrink-0 overflow-hidden rounded-2xl border border-[#2A2A30] bg-black">
                    <img
                      src="/logo-mk.jpg"
                      alt="MK duCorte"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#242428] bg-[#18181B] px-2.5 py-0.5 text-xs font-semibold text-zinc-200 tabular-nums">
                        <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                        {shop.rating.toFixed(1)}
                      </span>
                      {shop.isEmergencyClosed ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EF4444]/15 px-2.5 py-0.5 text-xs font-semibold text-[#EF4444]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444]" />
                          Fechado por imprevisto
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#22C55E]/15 px-2.5 py-0.5 text-xs font-semibold text-[#22C55E]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
                          Aberto para agendamentos
                        </span>
                      )}
                    </div>
                    <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                      Barbearia MK duCorte
                    </h1>
                    <div className="space-y-0.5">
                      <p className="flex items-start gap-1.5 text-sm text-zinc-400">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
                        <span>{shop.address}</span>
                      </p>
                      <p className="pl-5 text-xs text-zinc-500">
                        Ao lado do Medalhão de Ouro · Seg a sáb, das 9h às 20h
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  <a
                    href={shop.mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#242428] bg-[#18181B] px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:border-[#3A3A42] hover:text-white"
                  >
                    <MapPin className="h-4 w-4 text-zinc-400" />
                    Google Maps
                    <ExternalLink className="h-3 w-3 opacity-60" />
                  </a>
                  <a
                    href={shopWhatsAppUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#22C55E]/30 bg-[#22C55E]/15 px-3.5 py-2 text-xs font-semibold text-[#22C55E] transition hover:bg-[#22C55E]/25"
                  >
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp
                  </a>
                </div>
              </div>
            </section>

            {/* CONFIRMED STATE */}
            {confirmed ? (
              <section className="rounded-2xl border border-[#22C55E]/40 bg-[#111113]/75 p-6 space-y-6">
                <div className="flex flex-col items-center text-center space-y-3">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#22C55E]/30 bg-[#22C55E]/15 text-[#22C55E]">
                    <Check className="h-8 w-8" />
                  </div>
                  <h2 className="text-2xl font-bold text-white">Agendamento Confirmado!</h2>
                  <p className="text-sm text-zinc-400 max-w-md">
                    Seu horário na <strong className="text-zinc-200">MK duCorte</strong> está garantido.
                    Guarde seu código de consulta abaixo:
                  </p>
                  <div className="rounded-2xl border border-[#3A3A42] bg-[#18181B] px-6 py-3">
                    <span className="block text-[11px] font-semibold uppercase tracking-widest text-zinc-400">
                      Código de Consulta
                    </span>
                    <span className="font-mono text-3xl font-black tracking-wider text-white">
                      {confirmed.bookingCode}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-[#242428] bg-[#18181B] p-4 space-y-3 text-sm tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Cliente</span>
                    <span className="font-medium text-white">{confirmed.clientName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">WhatsApp</span>
                    <span className="font-medium text-white">
                      {formatBrPhone(confirmed.clientPhone)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Data e Horário</span>
                    <span className="font-semibold text-white">
                      {formatShopDateBR(confirmed.startAt)} às {formatShopTimeBR(confirmed.startAt)}
                    </span>
                  </div>
                  <div className="border-t border-[#242428] pt-3 space-y-1.5">
                    {confirmed.services.map((s) => (
                      <div key={s.id} className="flex justify-between text-zinc-300">
                        <span>
                          {s.serviceName}{" "}
                          <span className="text-xs text-zinc-500">({s.durationMin} min)</span>
                        </span>
                        <span>{formatCurrencyBRL(s.priceCents)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="border-t border-[#242428] pt-3 flex justify-between font-bold text-base">
                    <span className="text-zinc-300">
                      Total ({formatDurationMin(confirmed.totalDurationMin)})
                    </span>
                    <span className="text-white">{formatCurrencyBRL(confirmed.totalCents)}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <a
                    href={buildWhatsAppUrl(
                      shop.phone,
                      `Olá MK duCorte! Acabei de agendar pelo site.\nCódigo: ${confirmed.bookingCode}\nNome: ${confirmed.clientName}\nData: ${formatShopDateBR(confirmed.startAt)} às ${formatShopTimeBR(confirmed.startAt)}`
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#15803D]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Falar no WhatsApp
                  </a>
                  <Link
                    href="/meus-agendamentos"
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#242428] bg-[#18181B] px-4 py-3 text-sm font-semibold text-white transition hover:border-[#3A3A42]"
                  >
                    <CalendarCheck className="h-4 w-4 text-zinc-300" />
                    Ver Meus Agendamentos
                  </Link>
                </div>

                <button
                  type="button"
                  onClick={resetFlow}
                  className="w-full min-h-[44px] text-center text-sm font-medium text-zinc-400 hover:text-white transition"
                >
                  Fazer outro agendamento
                </button>
              </section>
            ) : (
              <>
                {/* Stepper Indicator */}
                <nav aria-label="Etapas do agendamento" className="grid grid-cols-3 gap-2">
                  {[
                    { num: 1 as const, label: "1. Serviços" },
                    { num: 2 as const, label: "2. Data e Hora" },
                    { num: 3 as const, label: "3. Confirmação" },
                  ].map((item) => {
                    const active = step === item.num;
                    const done = step > item.num;
                    return (
                      <button
                        key={item.num}
                        type="button"
                        disabled={
                          (item.num === 2 && selectedIds.length === 0) ||
                          (item.num === 3 && (!selectedTime || selectedIds.length === 0))
                        }
                        onClick={() => setStep(item.num)}
                        className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 sm:px-3 py-2 text-xs font-bold transition sm:text-sm ${
                          active
                            ? "border-[#FAFAFA] bg-[#FAFAFA] text-[#09090B]"
                            : done
                              ? "border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]"
                              : "border-[#242428] bg-[#111113] text-zinc-500 disabled:opacity-50"
                        }`}
                      >
                        {done && <Check className="h-3.5 w-3.5 shrink-0" />}
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </nav>

                {/* STEP 1: SERVICES */}
                {step === 1 && (
                  <section className="rounded-2xl border border-[#242428] bg-[#111113]/75 p-5 space-y-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-500">
                          Passo 1 de 3
                        </p>
                        <h2 className="mt-0.5 text-lg font-bold text-white">Escolha os serviços</h2>
                        <p className="text-xs text-zinc-400">
                          Selecione 1 ou mais serviços para calcular o tempo e o valor total.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2.5 sm:flex-row">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                        <input
                          type="text"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Buscar serviço (ex: Corte, Barba, Nevou...)"
                          className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                        />
                      </div>
                      <select
                        value={sortBy}
                        onChange={(e) =>
                          setSortBy(
                            e.target.value as "default" | "name" | "price_asc" | "price_desc"
                          )
                        }
                        aria-label="Ordenar serviços"
                        className="min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3.5 text-sm text-zinc-200 focus:border-white focus:outline-none"
                      >
                        <option value="default">Ordenar: Padrão</option>
                        <option value="name">Nome (A–Z)</option>
                        <option value="price_asc">Menor valor</option>
                        <option value="price_desc">Maior valor</option>
                      </select>
                    </div>

                    <div className="space-y-2.5">
                      {filteredServices.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-[#242428] p-8 text-center text-sm text-zinc-400">
                          Nenhum serviço encontrado para &ldquo;{search}&rdquo;.
                        </div>
                      ) : (
                        filteredServices.map((service) => {
                          const isSelected = selectedIds.includes(service.id);
                          return (
                            <button
                              key={service.id}
                              type="button"
                              disabled={shop.isEmergencyClosed}
                              onClick={() => toggleService(service.id)}
                              className={`w-full flex items-center justify-between gap-4 rounded-xl border p-4 text-left transition min-h-[68px] ${
                                isSelected
                                  ? "border-[#FAFAFA] bg-[#18181B]"
                                  : "border-[#242428] bg-[#18181B]/40 hover:border-[#3A3A42] hover:bg-[#18181B]/80"
                              } disabled:opacity-50 disabled:cursor-not-allowed`}
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-white">{service.name}</p>
                                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-400 tabular-nums">
                                  <Clock className="h-3.5 w-3.5 text-zinc-500" />
                                  {formatDurationMin(service.durationMin)}
                                </p>
                              </div>
                              <div className="flex items-center gap-3 shrink-0">
                                <span className="font-bold text-white text-base tabular-nums">
                                  {formatCurrencyBRL(service.priceCents)}
                                </span>
                                <span
                                  className={`flex h-6 w-6 items-center justify-center rounded-md border transition ${
                                    isSelected
                                      ? "border-[#FAFAFA] bg-[#FAFAFA] text-[#09090B]"
                                      : "border-[#3A3A42] bg-transparent text-transparent"
                                  }`}
                                >
                                  <Check className="h-4 w-4 stroke-[3]" />
                                </span>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>

                    {/* Desktop Continue Bar */}
                    {selectedIds.length > 0 && !shop.isEmergencyClosed && (
                      <div className="hidden lg:flex items-center justify-between rounded-xl border border-[#3A3A42] bg-[#18181B] p-4">
                        <div className="tabular-nums">
                          <p className="text-xs text-zinc-400">
                            {selectedIds.length}{" "}
                            {selectedIds.length === 1
                              ? "serviço selecionado"
                              : "serviços selecionados"}{" "}
                            · {formatDurationMin(totalDurationMin)}
                          </p>
                          <p className="text-lg font-extrabold text-white">
                            {formatCurrencyBRL(totalCents)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleGoToStep2}
                          className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#FAFAFA] px-6 py-2.5 text-sm font-bold text-[#09090B] transition hover:bg-[#E4E4E7]"
                        >
                          Escolher Horário
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </section>
                )}

                {/* STEP 2: DATE & TIME */}
                {step === 2 && (
                  <section className="rounded-2xl border border-[#242428] bg-[#111113]/75 p-5 space-y-5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-500">
                          Passo 2 de 3
                        </p>
                        <h2 className="mt-0.5 text-lg font-bold text-white">
                          Escolha a data e horário
                        </h2>
                        <p className="text-xs text-zinc-400 tabular-nums">
                          Duração total:{" "}
                          <strong className="text-zinc-200">
                            {formatDurationMin(totalDurationMin)}
                          </strong>{" "}
                          · <strong className="text-white">{formatCurrencyBRL(totalCents)}</strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#242428] bg-[#18181B] px-3 text-xs font-semibold text-zinc-300 transition hover:border-[#3A3A42] hover:text-white"
                      >
                        <ChevronLeft className="h-4 w-4" />
                        Serviços
                      </button>
                    </div>

                    {/* Date Picker Strip (up to 30 days) */}
                    <div>
                      <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-zinc-400">
                        <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                        Selecione o dia (próximos 30 dias)
                      </p>
                      <div className="flex gap-2 overflow-x-auto pb-2">
                        {dateOptions.map((d) => {
                          const active = selectedDate === d.dateStr;
                          return (
                            <button
                              key={d.dateStr}
                              type="button"
                              disabled={!d.isOpen}
                              onClick={() => setSelectedDate(d.dateStr)}
                              className={`flex min-w-[74px] flex-col items-center rounded-xl border px-3 py-2.5 transition tabular-nums ${
                                active
                                  ? "border-[#FAFAFA] bg-[#FAFAFA] text-[#09090B]"
                                  : d.isOpen
                                    ? "border-[#242428] bg-[#18181B] text-zinc-200 hover:border-[#3A3A42] hover:text-white"
                                    : "border-[#242428]/40 bg-[#18181B]/30 text-zinc-600 cursor-not-allowed"
                              }`}
                            >
                              <span className="text-[11px] font-semibold">{d.dayShort}</span>
                              <span className="text-lg font-extrabold leading-tight">
                                {d.dayNum}
                              </span>
                              <span className="text-[10px] opacity-80">
                                {d.isOpen ? d.monthShort : "Fechado"}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Available Slots */}
                    <div>
                      <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-zinc-400">
                        <Clock className="h-3.5 w-3.5 text-zinc-400" />
                        Horários disponíveis (fuso Palmas/TO)
                      </p>

                      {loadingSlots ? (
                        <div className="flex items-center justify-center gap-2 rounded-xl border border-[#242428] bg-[#18181B]/60 py-10 text-sm text-zinc-400">
                          <Loader2 className="h-5 w-5 animate-spin text-white" />
                          Calculando horários livres...
                        </div>
                      ) : slotsError ? (
                        <div className="rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-4 text-sm text-red-200">
                          {slotsError}
                        </div>
                      ) : slots.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-[#242428] bg-[#18181B]/40 p-8 text-center space-y-1">
                          <p className="font-semibold text-zinc-200">
                            Nenhum horário disponível nesta data
                          </p>
                          <p className="text-xs text-zinc-500">
                            Tente selecionar outro dia acima ou fale conosco pelo WhatsApp.
                          </p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                          {slots.map((slot) => {
                            const active = selectedTime === slot.time;
                            return (
                              <button
                                key={slot.time}
                                type="button"
                                onClick={() => setSelectedTime(slot.time)}
                                className={`min-h-[46px] rounded-xl border text-sm font-bold tabular-nums transition ${
                                  active
                                    ? "border-[#FAFAFA] bg-[#FAFAFA] text-[#09090B]"
                                    : "border-[#242428] bg-[#18181B] text-zinc-200 hover:border-[#3A3A42] hover:text-white"
                                }`}
                              >
                                {slot.time}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {selectedTime && (
                      <div className="flex justify-end pt-2">
                        <button
                          type="button"
                          onClick={() => setStep(3)}
                          className="w-full sm:w-auto inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#FAFAFA] px-6 py-3 text-sm font-bold text-[#09090B] transition hover:bg-[#E4E4E7]"
                        >
                          Continuar para Confirmação
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </section>
                )}

                {/* STEP 3: CONFIRMATION */}
                {step === 3 && (
                  <section className="rounded-2xl border border-[#242428] bg-[#111113]/75 p-5 space-y-5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-500">
                          Passo 3 de 3
                        </p>
                        <h2 className="mt-0.5 text-lg font-bold text-white">Confirme seus dados</h2>
                        <p className="text-xs text-zinc-400">
                          Sem cadastro demorado — apenas seu nome e WhatsApp.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#242428] bg-[#18181B] px-3 text-xs font-semibold text-zinc-300 transition hover:border-[#3A3A42] hover:text-white"
                      >
                        <ChevronLeft className="h-4 w-4" />
                        Horário
                      </button>
                    </div>

                    {/* Booking Summary */}
                    <div className="rounded-xl border border-[#242428] bg-[#18181B] p-4 space-y-2.5 text-sm tabular-nums">
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-400">Data e Horário</span>
                        <span className="font-bold text-white">
                          {selectedDate.split("-").reverse().join("/")} às {selectedTime}
                        </span>
                      </div>
                      <div className="border-t border-[#242428] pt-2.5 space-y-1">
                        {selectedServices.map((s) => (
                          <div key={s.id} className="flex justify-between text-zinc-300">
                            <span>
                              {s.name}{" "}
                              <span className="text-xs text-zinc-500">({s.durationMin} min)</span>
                            </span>
                            <span>{formatCurrencyBRL(s.priceCents)}</span>
                          </div>
                        ))}
                      </div>
                      <div className="border-t border-[#242428] pt-2.5 flex justify-between font-bold text-base">
                        <span className="text-zinc-300">
                          Total ({formatDurationMin(totalDurationMin)})
                        </span>
                        <span className="text-white">{formatCurrencyBRL(totalCents)}</span>
                      </div>
                    </div>

                    {submitError && (
                      <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3.5 text-sm text-red-200">
                        {submitError}
                      </div>
                    )}

                    <form onSubmit={handleSubmitBooking} className="space-y-4">
                      <div>
                        <label
                          htmlFor="clientName"
                          className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400"
                        >
                          Seu Nome
                        </label>
                        <input
                          id="clientName"
                          type="text"
                          required
                          minLength={2}
                          value={clientName}
                          onChange={(e) => setClientName(e.target.value)}
                          placeholder="Ex: João Carlos"
                          className="w-full min-h-[48px] rounded-xl border border-[#242428] bg-[#18181B] px-4 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="clientPhone"
                          className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400"
                        >
                          WhatsApp (com DDD)
                        </label>
                        <input
                          id="clientPhone"
                          type="tel"
                          required
                          inputMode="tel"
                          value={clientPhone}
                          onChange={(e) => setClientPhone(maskBrPhoneInput(e.target.value))}
                          placeholder="(63) 98428-5282"
                          className="w-full min-h-[48px] rounded-xl border border-[#242428] bg-[#18181B] px-4 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                        />
                      </div>

                      <div className="flex items-start gap-2.5 rounded-xl border border-[#242428] bg-[#18181B] p-3.5 text-xs text-zinc-300">
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
                        <span>
                          Pagamento realizado presencialmente na barbearia. Você receberá um código
                          para consultar ou cancelar online com até{" "}
                          {Math.floor(shop.minCancelNoticeMin / 60)}h de antecedência.
                        </span>
                      </div>

                      <button
                        type="submit"
                        disabled={submitting || shop.isEmergencyClosed}
                        className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FAFAFA] px-6 py-3.5 text-base font-extrabold text-[#09090B] transition hover:bg-[#E4E4E7] disabled:opacity-50"
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="h-5 w-5 animate-spin" />
                            Confirmando...
                          </>
                        ) : (
                          <>
                            <Check className="h-5 w-5" />
                            Confirmar Agendamento
                          </>
                        )}
                      </button>
                    </form>
                  </section>
                )}
              </>
            )}
          </div>

          {/* RIGHT COLUMN: Shop Info Sidebar */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="rounded-2xl border border-[#242428] bg-[#111113]/75 p-5 space-y-5 lg:sticky lg:top-24">
              {/* Expediente */}
              <div>
                <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-zinc-300">
                  <Clock className="h-4 w-4 text-zinc-400" />
                  Expediente Semanal
                </h3>
                <ul className="space-y-1.5 text-sm tabular-nums">
                  {[1, 2, 3, 4, 5, 6, 0].map((dow) => {
                    const h = hoursByDay.get(dow);
                    return (
                      <li key={dow} className="flex items-center justify-between text-zinc-400">
                        <span>{DAY_NAMES_PT[dow]}</span>
                        {h?.isOpen ? (
                          <span className="font-medium text-zinc-200">
                            {h.openTime} – {h.closeTime}
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-zinc-600">Fechado</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="border-t border-[#242428] pt-4">
                <h3 className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-zinc-300">
                  <Scissors className="h-4 w-4 text-zinc-400" />
                  Comodidades
                </h3>
                <div className="flex flex-wrap gap-2">
                  {shop.amenitiesList.map((item) => (
                    <span
                      key={item}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#242428] bg-[#18181B] px-2.5 py-1.5 text-xs font-medium text-zinc-300"
                    >
                      <AmenityIcon label={item} />
                      {item}
                    </span>
                  ))}
                </div>
              </div>

              <div className="border-t border-[#242428] pt-4">
                <h3 className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-zinc-300">
                  <CreditCard className="h-4 w-4 text-zinc-400" />
                  Formas de Pagamento
                </h3>
                <div className="flex flex-wrap gap-2">
                  {shop.paymentMethodsList.map((method) => (
                    <span
                      key={method}
                      className="rounded-lg border border-[#242428] bg-[#18181B] px-2.5 py-1 text-xs font-medium text-zinc-300"
                    >
                      {method}
                    </span>
                  ))}
                </div>
              </div>

              <div className="border-t border-[#242428] pt-4 space-y-2.5">
                <div className="flex items-center gap-2 text-sm text-zinc-300 tabular-nums">
                  <Phone className="h-4 w-4 text-zinc-400" />
                  <span>{formatBrPhone(shop.phone)}</span>
                </div>
                <a
                  href={shopWhatsAppUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#22C55E]/30 bg-[#22C55E]/15 px-4 py-2.5 text-sm font-semibold text-[#22C55E] transition hover:bg-[#22C55E]/25"
                >
                  <MessageCircle className="h-4 w-4" />
                  Chamar no WhatsApp
                </a>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Mobile Sticky Bottom CTA on Step 1 */}
      {!confirmed && step === 1 && selectedIds.length > 0 && !shop.isEmergencyClosed && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#242428] bg-[#111113]/95 p-3.5 backdrop-blur-md lg:hidden">
          <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
            <div className="tabular-nums">
              <p className="text-xs text-zinc-400">
                {selectedIds.length} {selectedIds.length === 1 ? "item" : "itens"} ·{" "}
                {formatDurationMin(totalDurationMin)}
              </p>
              <p className="text-lg font-extrabold text-white">
                {formatCurrencyBRL(totalCents)}
              </p>
            </div>
            <button
              type="button"
              onClick={handleGoToStep2}
              className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-[#FAFAFA] px-5 py-2.5 text-sm font-bold text-[#09090B] transition hover:bg-[#E4E4E7]"
            >
              Escolher Horário
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
