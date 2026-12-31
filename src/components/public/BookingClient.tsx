"use client";

import { useState, useMemo, useEffect, useCallback, useRef, type ReactNode } from "react";
import Link from "next/link";
import {
  MapPin,
  Clock,
  Search,
  ArrowUpRight,
  Navigation,
  Check,
  ChevronRight,
  ChevronLeft,
  ShieldCheck,
  Wifi,
  Car,
  Accessibility,
  Baby,
  AlertTriangle,
  MessageCircle,
  CalendarCheck,
  CalendarPlus,
  Copy,
  Loader2,
  User,
  MoreVertical,
  X,
  Star,
} from "lucide-react";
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

export interface PublicBarber {
  id: string;
  name: string;
  role: string;
  avgRating?: number | null;
  reviewCount?: number;
}

export interface PublicReviewItem {
  id: string;
  rating: number;
  comment: string | null;
  clientName: string;
  barberName: string;
  createdAt: string;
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
  barberName?: string | null;
  barber?: { id: string; name: string } | null;
  services: Array<{ id: string; serviceName: string; priceCents: number; durationMin: number }>;
}

interface BookingClientProps {
  shop: PublicShopData;
  businessHours: PublicBusinessHour[];
  services: PublicService[];
  barbers?: PublicBarber[];
  recentReviews?: PublicReviewItem[];
  todayDateStr: string;
  initialClient?: { name: string; phone: string } | null;
}

interface GalleryPhoto {
  src: string;
  legenda: string;
}

const PHOTOS: { hero: string | null; sobre: GalleryPhoto[]; galeria: GalleryPhoto[] } = {
  hero: null,
  sobre: [],
  galeria: [],
};

function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (
      !el ||
      !("IntersectionObserver" in window) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    el.classList.add("mk-reveal");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          el.classList.add("is-in");
          observer.disconnect();
        }
      },
      { threshold: 0.08 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={className} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

function useScrolled() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    const update = () => {
      rafId = 0;
      setScrolled(window.scrollY > 40);
      if (!reduced) {
        document.documentElement.style.setProperty("--sy", String(Math.min(window.scrollY, 1200)));
      }
    };
    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return scrolled;
}

function handleSpotlightMove(e: React.PointerEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
}

function handleMagneticMove(e: React.PointerEvent<HTMLElement>) {
  if (e.pointerType === "touch") return;
  const rect = e.currentTarget.getBoundingClientRect();
  const x = (e.clientX - rect.left - rect.width / 2) * 0.18;
  const y = (e.clientY - rect.top - rect.height / 2) * 0.22;
  e.currentTarget.style.setProperty("--tx", `${x.toFixed(1)}px`);
  e.currentTarget.style.setProperty("--ty", `${y.toFixed(1)}px`);
}

function handleMagneticLeave(e: React.PointerEvent<HTMLElement>) {
  e.currentTarget.style.setProperty("--tx", "0px");
  e.currentTarget.style.setProperty("--ty", "0px");
}

function AmenityIcon({ label }: { label: string }) {
  const lower = label.toLowerCase();
  if (lower.includes("wi-fi") || lower.includes("wifi"))
    return <Wifi className="mk-ico" aria-hidden="true" />;
  if (lower.includes("estacionamento")) return <Car className="mk-ico" aria-hidden="true" />;
  if (lower.includes("acessibilidade"))
    return <Accessibility className="mk-ico" aria-hidden="true" />;
  if (lower.includes("criança")) return <Baby className="mk-ico" aria-hidden="true" />;
  return <Check className="mk-ico" aria-hidden="true" />;
}

export function BookingClient({
  shop,
  businessHours,
  services,
  barbers = [],
  recentReviews = [],
  todayDateStr,
  initialClient = null,
}: BookingClientProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"default" | "name" | "price_asc" | "price_desc">("default");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [selectedBarberId, setSelectedBarberId] = useState<string>("ANY");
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
  const [copiedCode, setCopiedCode] = useState(false);
  const [showIntro, setShowIntro] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem("mk_intro_seen") === "1") {
        setShowIntro(false);
      } else {
        sessionStorage.setItem("mk_intro_seen", "1");
      }
    } catch {
      // ignore sessionStorage restrictions
    }
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const hoursByDay = useMemo(() => {
    const map = new Map<number, PublicBusinessHour>();
    for (const h of businessHours) map.set(h.dayOfWeek, h);
    return map;
  }, [businessHours]);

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

  const slotsAbortRef = useRef<AbortController | null>(null);
  const scrolled = useScrolled();
  const exceedsMaxDuration = totalDurationMin > 480;

  const scrollToBooking = () => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document
      .getElementById("agendar")
      ?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };

  const selectFromCatalog = (id: string) => {
    setConfirmed(null);
    setSelectedTime(null);
    setSubmitError(null);
    setSelectedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setStep(1);
    scrollToBooking();
  };

  const toggleService = (id: string) => {
    setSelectedTime(null);
    setSubmitError(null);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const fetchSlots = useCallback(async (dateStr: string, durationMin: number, barberId: string) => {
    if (durationMin <= 0 || durationMin > 480) return;
    slotsAbortRef.current?.abort();
    const controller = new AbortController();
    slotsAbortRef.current = controller;

    setLoadingSlots(true);
    setSlotsError(null);
    setSelectedTime(null);
    try {
      const res = await fetch(
        `/api/availability?date=${encodeURIComponent(dateStr)}&durationMin=${durationMin}&barberId=${encodeURIComponent(barberId)}`,
        { signal: controller.signal }
      );
      const data = await res.json();
      if (controller.signal.aborted) return;
      if (!res.ok) {
        setSlotsError(data.error ?? "Erro ao buscar horários.");
        setSlots([]);
      } else {
        setSlots(data.slots ?? []);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      if (controller.signal.aborted) return;
      setSlotsError("Não foi possível conectar ao servidor.");
      setSlots([]);
    } finally {
      if (!controller.signal.aborted) {
        setLoadingSlots(false);
      }
    }
  }, []);

  useEffect(() => {
    if (step === 2 && totalDurationMin > 0 && totalDurationMin <= 480 && !shop.isEmergencyClosed) {
      fetchSlots(selectedDate, totalDurationMin, selectedBarberId);
    }
    return () => {
      slotsAbortRef.current?.abort();
    };
  }, [step, selectedDate, totalDurationMin, selectedBarberId, shop.isEmergencyClosed, fetchSlots]);

  const handleGoToStep2 = () => {
    if (selectedIds.length === 0 || exceedsMaxDuration) return;
    setSubmitError(null);
    const currentOption = dateOptions.find((d) => d.dateStr === selectedDate);
    if (currentOption && !currentOption.isOpen) {
      const firstOpen = dateOptions.find((d) => d.isOpen);
      if (firstOpen) setSelectedDate(firstOpen.dateStr);
    }
    setStep(2);
    scrollToBooking();
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTime || selectedIds.length === 0) return;
    if (clientName.trim().length < 2) {
      setSubmitError("Informe seu nome completo (mínimo de 2 caracteres).");
      return;
    }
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
          barberId: selectedBarberId === "ANY" ? null : selectedBarberId,
          clientName,
          clientPhone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error ?? "Não foi possível confirmar o agendamento.");
        if (res.status === 409) {
          setStep(2);
        }
        return;
      }

      const appt: ConfirmedBooking = data.appointment;
      saveStoredBooking({ bookingCode: appt.bookingCode, phone: appt.clientPhone });
      setConfirmed(appt);
      scrollToBooking();
    } catch {
      setSubmitError("Erro de conexão. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  const resetFlow = () => {
    setConfirmed(null);
    setCopiedCode(false);
    setSelectedIds([]);
    setSelectedBarberId("ANY");
    setSelectedTime(null);
    setClientName(initialClient?.name ?? "");
    setClientPhone(initialClient?.phone ? formatBrPhone(initialClient.phone) : "");
    setSubmitError(null);
    setStep(1);
  };

  const copyTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) {
        window.clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  const handleCopyBookingCode = async () => {
    if (!confirmed) return;
    try {
      await navigator.clipboard.writeText(confirmed.bookingCode);
      setCopiedCode(true);
      if (copyTimeoutRef.current) {
        window.clearTimeout(copyTimeoutRef.current);
      }
      copyTimeoutRef.current = window.setTimeout(() => {
        setCopiedCode(false);
      }, 2000);
    } catch {
      // ignore clipboard permission errors
    }
  };

  const handleDownloadIcs = () => {
    if (!confirmed) return;
    const formatIcsUtc = (iso: string) => {
      const d = new Date(iso);
      const pad = (n: number) => String(n).padStart(2, "0");
      return (
        d.getUTCFullYear().toString() +
        pad(d.getUTCMonth() + 1) +
        pad(d.getUTCDate()) +
        "T" +
        pad(d.getUTCHours()) +
        pad(d.getUTCMinutes()) +
        pad(d.getUTCSeconds()) +
        "Z"
      );
    };
    const escapeIcs = (str: string) =>
      str
        .replace(/\\/g, "\\\\")
        .replace(/\r?\n/g, "\\n")
        .replace(/,/g, "\\,")
        .replace(/;/g, "\\;");

    const servicesList = confirmed.services.map((s) => s.serviceName).join(", ");
    const summary = escapeIcs(`MK duCorte — ${servicesList}`);
    const location = escapeIcs(`${shop.address} — https://maps.app.goo.gl/Videe1BRpgifhCYG9`);
    const descriptionParts = [
      `Código: ${confirmed.bookingCode}`,
      confirmedBarberName ? `Profissional: ${confirmedBarberName}` : null,
      `Serviços: ${servicesList}`,
      `Total: ${formatCurrencyBRL(confirmed.totalCents)} (${formatDurationMin(confirmed.totalDurationMin)})`,
    ].filter(Boolean);
    const description = escapeIcs(descriptionParts.join("\n"));

    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Barbearia MK duCorte//Agendamento Online//PT-BR",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      `UID:${confirmed.bookingCode}@mkducorte`,
      `DTSTAMP:${formatIcsUtc(new Date().toISOString())}`,
      `DTSTART:${formatIcsUtc(confirmed.startAt)}`,
      `DTEND:${formatIcsUtc(confirmed.endAt)}`,
      `SUMMARY:${summary}`,
      `DESCRIPTION:${description}`,
      `LOCATION:${location}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `mk-ducorte-${confirmed.bookingCode.toLowerCase()}.ics`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const selectedBarberLabel =
    selectedBarberId === "ANY"
      ? barbers.length === 1
        ? barbers[0].name
        : "Sem preferência (primeiro livre)"
      : barbers.find((b) => b.id === selectedBarberId)?.name ??
        "Sem preferência (primeiro livre)";
  const confirmedBarberName = confirmed?.barberName ?? confirmed?.barber?.name ?? null;

  const shopWhatsAppUrl = buildWhatsAppUrl(
    shop.phone,
    "Olá! Gostaria de falar com a Barbearia MK duCorte."
  );
  const shopCoords = "-10.255667,-48.339345";
  const officialMapsUrl = "https://maps.app.goo.gl/Videe1BRpgifhCYG9";
  const routeUrl = `https://www.google.com/maps/dir/?api=1&destination=${shopCoords}`;
  const cancelNoticeLabel = formatDurationMin(shop.minCancelNoticeMin);
  const isClosed = shop.isEmergencyClosed;

  return (
    <div className="mk">
        <a href="#conteudo" className="mk-skip">
          Pular para o conteúdo
        </a>

        {/* Abertura */}
        {showIntro && (
          <div className="mk-intro" aria-hidden="true">
            <img src="/logo-mk.jpg" alt="" />
            <span />
          </div>
        )}

        {/* Navegação */}
        <header className="mk-nav" data-scrolled={scrolled || mobileMenuOpen}>
          <Link
            href="/"
            onClick={() => {
              setMobileMenuOpen(false);
              if (confirmed) resetFlow();
            }}
            className="mk-brand"
          >
            <img src="/logo-mk.jpg" alt="" />
            <span>MK duCorte</span>
          </Link>
          <nav aria-label="Principal">
            <a href="#sobre" className="mk-hide-sm">
              A barbearia
            </a>
            <a href="#servicos" className="mk-hide-sm">
              Serviços
            </a>
            <a href="#local" className="mk-hide-sm">
              Onde estamos
            </a>
            <Link href="/meus-agendamentos" className="mk-hide-sm">
              Meus Agendamentos
            </Link>
            <Link href="/perfil">Perfil</Link>
            <button
              type="button"
              className="mk-menu-btn mk-only-sm"
              aria-label={mobileMenuOpen ? "Fechar menu" : "Mais opções"}
              aria-expanded={mobileMenuOpen}
              aria-controls="mk-mobile-drawer"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              {mobileMenuOpen ? (
                <X size={16} aria-hidden="true" />
              ) : (
                <MoreVertical size={16} aria-hidden="true" />
              )}
            </button>
          </nav>
        </header>

        {/* Menu Mobile */}
        {mobileMenuOpen && (
          <>
            <div
              className="mk-mobile-backdrop"
              aria-hidden="true"
              onClick={() => setMobileMenuOpen(false)}
            />
            <nav
              id="mk-mobile-drawer"
              className="mk-mobile-drawer"
              aria-label="Menu mobile"
            >
              <Link href="/meus-agendamentos" onClick={() => setMobileMenuOpen(false)}>
                Meus Agendamentos
              </Link>
              <a href="#sobre" onClick={() => setMobileMenuOpen(false)}>
                A barbearia
              </a>
              <a href="#servicos" onClick={() => setMobileMenuOpen(false)}>
                Serviços
              </a>
              <a href="#local" onClick={() => setMobileMenuOpen(false)}>
                Onde estamos
              </a>
            </nav>
          </>
        )}

        {/* Alerta de emergência */}
        {isClosed && (
          <div className="mk-alert-bar" role="alert">
            <AlertTriangle className="mk-ico" aria-hidden="true" />
            <div>
              <strong>Barbearia fechada temporariamente por imprevisto</strong>
              <p>
                {shop.emergencyReason ||
                  "Novos agendamentos estão pausados no momento. Fale conosco pelo WhatsApp para mais informações."}
              </p>
            </div>
          </div>
        )}

        <main id="conteudo">
        {/* Hero */}
        <section className="mk-hero">
          <div className="mk-hero-bg" aria-hidden="true">
            {PHOTOS.hero && <img src={PHOTOS.hero} alt="" className="mk-hero-photo" />}
            <span className="mk-beam" />
          </div>

          <div className="mk-hero-content">
            <p className="mk-eyebrow mk-fade" style={{ animationDelay: showIntro ? "1.1s" : "0s" }}>
              <span className={`mk-dot ${isClosed ? "is-closed" : ""}`} aria-hidden="true" />
              {isClosed ? "Fechado por imprevisto" : "Aberto para agendamentos"} · Palmas/TO
            </p>
            <h1>
              {["Mais que um corte.", "É a sua identidade."].map((line, idx) => (
                <span key={line} className="mk-line">
                  <span
                    style={{
                      animationDelay: showIntro ? `${1.15 + idx * 0.16}s` : `${idx * 0.08}s`,
                    }}
                  >
                    {idx === 1 ? <em>{line}</em> : `${line} `}
                  </span>
                </span>
              ))}
            </h1>
            <div
              className="mk-hero-foot mk-fade"
              style={{ animationDelay: showIntro ? "1.6s" : "0.18s" }}
            >
              <p>
                Corte, barba, sobrancelha, luzes, nevou e pigmentação. Escolha o serviço, o dia e o
                horário sem precisar mandar mensagem.
              </p>
              <a
                href="#agendar"
                className="mk-btn mk-btn-solid mk-magnetic"
                onPointerMove={handleMagneticMove}
                onPointerLeave={handleMagneticLeave}
              >
                Agendar horário <ArrowUpRight className="mk-ico mk-arrow" aria-hidden="true" />
              </a>
            </div>
          </div>

          <a href="#sobre" className="mk-scroll" aria-label="Rolar para baixo">
            <span />
          </a>
        </section>

        {/* Sobre */}
        <section id="sobre" className="mk-section mk-about">
          <Reveal>
            <p className="mk-eyebrow">A barbearia</p>
            <h2>
              Barbearia <em>MK duCorte</em>
            </h2>
          </Reveal>
          <Reveal delay={120} className="mk-about-text">
            <p>
              No Plano Diretor Sul, em Palmas, ao lado do Medalhão de Ouro. Seu horário é marcado
              online, com o valor e a duração de cada serviço à vista antes de confirmar.
            </p>
            <ul className="mk-tags">
              {shop.amenitiesList.map((item) => (
                <li key={item}>
                  <AmenityIcon label={item} />
                  {item}
                </li>
              ))}
            </ul>
          </Reveal>
          {PHOTOS.sobre.length > 0 && (
            <div className="mk-about-photos">
              {PHOTOS.sobre.map((photo, idx) => (
                <Reveal key={photo.src} delay={idx * 120}>
                  <figure className="mk-photo">
                    <img src={photo.src} alt={photo.legenda} loading="lazy" />
                    <figcaption>{photo.legenda}</figcaption>
                  </figure>
                </Reveal>
              ))}
            </div>
          )}
        </section>

        {/* Catálogo de serviços */}
        <section id="servicos" className="mk-section">
          <Reveal>
            <p className="mk-eyebrow">Serviços</p>
            <h2>
              O que fazemos <em>na cadeira</em>
            </h2>
          </Reveal>
          <ul className="mk-catalog">
            {services.map((service, idx) => (
              <li key={service.id}>
                <Reveal delay={(idx % 4) * 70}>
                  <button
                    type="button"
                    className="mk-spotlight"
                    onPointerMove={handleSpotlightMove}
                    onClick={() => selectFromCatalog(service.id)}
                    disabled={isClosed}
                  >
                    <span className="mk-num">{String(idx + 1).padStart(2, "0")}</span>
                    <span className="mk-catalog-info">
                      <span className="mk-catalog-name">{service.name}</span>
                      <span className="mk-catalog-meta">
                        <Clock className="mk-ico" aria-hidden="true" />{" "}
                        {formatDurationMin(service.durationMin)}
                      </span>
                    </span>
                    <span className="mk-catalog-price">
                      {formatCurrencyBRL(service.priceCents)}
                    </span>
                    <span className="mk-catalog-go">
                      <span>Agendar</span>{" "}
                      <ArrowUpRight className="mk-ico mk-arrow" aria-hidden="true" />
                    </span>
                  </button>
                </Reveal>
              </li>
            ))}
          </ul>
        </section>

        {/* Galeria */}
        {PHOTOS.galeria.length > 0 && (
          <section id="galeria" className="mk-section">
            <Reveal>
              <p className="mk-eyebrow">Galeria</p>
              <h2>
                Trabalhos <em>da casa</em>
              </h2>
            </Reveal>
            <div className="mk-gallery">
              {PHOTOS.galeria.map((photo, idx) => (
                <Reveal key={photo.src} delay={(idx % 3) * 100}>
                  <figure className="mk-photo">
                    <img src={photo.src} alt={photo.legenda} loading="lazy" />
                    <figcaption>{photo.legenda}</figcaption>
                  </figure>
                </Reveal>
              ))}
            </div>
          </section>
        )}

        {/* Agendamento */}
        <section id="agendar" className="mk-section mk-booking">
          <Reveal>
            <p className="mk-eyebrow">Agendamento online</p>
            <h2>
              Reserve <em>seu horário</em>
            </h2>
          </Reveal>

          {confirmed ? (
            <div className="mk-panel mk-step mk-done" role="status" aria-live="polite">
              <svg viewBox="0 0 80 80" className="mk-check" aria-hidden="true">
                <circle cx="40" cy="40" r="37" />
                <path d="M24 41l11 11 22-24" />
              </svg>
              <h3>Agendamento Confirmado!</h3>
              <p className="mk-muted">
                Seu horário na MK duCorte está garantido. Guarde seu código de consulta:
              </p>
              <p className="mk-code">{confirmed.bookingCode}</p>

              <dl className="mk-summary">
                <div>
                  <dt>Cliente</dt>
                  <dd>{confirmed.clientName}</dd>
                </div>
                <div>
                  <dt>WhatsApp</dt>
                  <dd>{formatBrPhone(confirmed.clientPhone)}</dd>
                </div>
                <div>
                  <dt>Data e Horário</dt>
                  <dd>
                    {formatShopDateBR(confirmed.startAt)} às {formatShopTimeBR(confirmed.startAt)}
                  </dd>
                </div>
                {confirmedBarberName && (
                  <div>
                    <dt>Profissional</dt>
                    <dd>{confirmedBarberName}</dd>
                  </div>
                )}
                {confirmed.services.map((s) => (
                  <div key={s.id}>
                    <dt>
                      {s.serviceName} ({s.durationMin} min)
                    </dt>
                    <dd>{formatCurrencyBRL(s.priceCents)}</dd>
                  </div>
                ))}
                <div className="mk-total">
                  <dt>Total ({formatDurationMin(confirmed.totalDurationMin)})</dt>
                  <dd>{formatCurrencyBRL(confirmed.totalCents)}</dd>
                </div>
              </dl>

              <div className="mk-actions">
                <a
                  href={buildWhatsAppUrl(
                    shop.phone,
                    `Olá MK duCorte! Acabei de agendar pelo site.\nCódigo: ${confirmed.bookingCode}\nNome: ${confirmed.clientName}\nData: ${formatShopDateBR(confirmed.startAt)} às ${formatShopTimeBR(confirmed.startAt)}`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="mk-btn mk-btn-solid"
                >
                  <MessageCircle className="mk-ico" aria-hidden="true" /> Falar no WhatsApp
                </a>
                <button type="button" onClick={handleCopyBookingCode} className="mk-btn">
                  {copiedCode ? (
                    <>
                      <Check className="mk-ico" aria-hidden="true" /> Copiado!
                    </>
                  ) : (
                    <>
                      <Copy className="mk-ico" aria-hidden="true" /> Copiar código (
                      {confirmed.bookingCode})
                    </>
                  )}
                </button>
                <button type="button" onClick={handleDownloadIcs} className="mk-btn">
                  <CalendarPlus className="mk-ico" aria-hidden="true" /> Adicionar ao Calendário
                  (.ics)
                </button>
                <Link href="/meus-agendamentos" className="mk-btn">
                  <CalendarCheck className="mk-ico" aria-hidden="true" /> Ver Meus Agendamentos
                </Link>
              </div>

              <button type="button" onClick={resetFlow} className="mk-link">
                Fazer outro agendamento
              </button>
            </div>
          ) : isClosed ? (
            <div className="mk-panel mk-step" role="alert">
              <h3>Agendamentos pausados temporariamente</h3>
              <p className="mk-muted" style={{ marginBottom: "1.5rem" }}>
                {shop.emergencyReason ||
                  "A barbearia está fechada temporariamente por imprevisto. Fale conosco pelo WhatsApp para mais informações."}
              </p>
              <div className="mk-actions">
                <a
                  href={shopWhatsAppUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mk-btn mk-btn-solid"
                >
                  <MessageCircle className="mk-ico" aria-hidden="true" /> Falar no WhatsApp
                </a>
              </div>
            </div>
          ) : (
            <div className="mk-panel">
              <nav aria-label="Etapas do agendamento" className="mk-stepper">
                {[
                  { num: 1 as const, label: "Serviços" },
                  { num: 2 as const, label: "Data e Hora" },
                  { num: 3 as const, label: "Confirmação" },
                ].map((item) => (
                  <button
                    key={item.num}
                    type="button"
                    aria-current={step === item.num ? "step" : undefined}
                    data-done={step > item.num}
                    disabled={
                      (item.num === 2 && (selectedIds.length === 0 || exceedsMaxDuration)) ||
                      (item.num === 3 &&
                        (!selectedTime || selectedIds.length === 0 || exceedsMaxDuration))
                    }
                    onClick={() => setStep(item.num)}
                  >
                    <span>{item.num}</span> {item.label}
                  </button>
                ))}
                <i style={{ transform: `scaleX(${step / 3})` }} aria-hidden="true" />
              </nav>

              {step === 1 && (
                <div key="s1" className="mk-step">
                  <h3>Escolha os serviços</h3>
                  <p className="mk-muted">
                    Selecione 1 ou mais para calcular o tempo e o valor total.
                  </p>

                  <div className="mk-filters">
                    <label className="mk-search">
                      <Search className="mk-ico" aria-hidden="true" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Buscar serviço (ex: Corte, Barba, Nevou...)"
                        aria-label="Buscar serviço"
                      />
                    </label>
                    <select
                      value={sortBy}
                      onChange={(e) =>
                        setSortBy(
                          e.target.value as "default" | "name" | "price_asc" | "price_desc"
                        )
                      }
                      aria-label="Ordenar serviços"
                    >
                      <option value="default">Ordenar: Padrão</option>
                      <option value="name">Nome (A–Z)</option>
                      <option value="price_asc">Menor valor</option>
                      <option value="price_desc">Maior valor</option>
                    </select>
                  </div>

                  <div className="mk-options">
                    {filteredServices.length === 0 ? (
                      <p className="mk-empty">Nenhum serviço encontrado para “{search}”.</p>
                    ) : (
                      filteredServices.map((service, idx) => (
                        <button
                          key={service.id}
                          type="button"
                          className="mk-spotlight"
                          onPointerMove={handleSpotlightMove}
                          disabled={isClosed}
                          aria-pressed={selectedIds.includes(service.id)}
                          onClick={() => toggleService(service.id)}
                          style={{ animationDelay: `${idx * 45}ms` }}
                        >
                          <span>
                            <strong>{service.name}</strong>
                            <small>
                              <Clock className="mk-ico" aria-hidden="true" />{" "}
                              {formatDurationMin(service.durationMin)}
                            </small>
                          </span>
                          <b>{formatCurrencyBRL(service.priceCents)}</b>
                          <i aria-hidden="true">
                            <Check className="mk-ico" aria-hidden="true" />
                          </i>
                        </button>
                      ))
                    )}
                  </div>

                  {exceedsMaxDuration && (
                    <p className="mk-error" role="alert" style={{ marginTop: "1rem" }}>
                      A duração total ({formatDurationMin(totalDurationMin)}) excede o limite de 8h
                      por agendamento. Divida em dois agendamentos ou fale conosco pelo WhatsApp.
                    </p>
                  )}

                  {selectedIds.length > 0 && !isClosed && (
                    <div className="mk-continue">
                      <p>
                        <small>
                          {selectedIds.length} {selectedIds.length === 1 ? "serviço" : "serviços"} ·{" "}
                          {formatDurationMin(totalDurationMin)}
                        </small>
                        <strong>{formatCurrencyBRL(totalCents)}</strong>
                      </p>
                      <button
                        type="button"
                        disabled={exceedsMaxDuration}
                        onClick={handleGoToStep2}
                        className="mk-btn mk-btn-solid"
                      >
                        Escolher Horário <ChevronRight className="mk-ico" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {step === 2 && (
                <div key="s2" className="mk-step">
                  <button type="button" onClick={() => setStep(1)} className="mk-link">
                    <ChevronLeft className="mk-ico" aria-hidden="true" /> Serviços
                  </button>
                  <h3>Escolha a data e horário</h3>
                  <p className="mk-muted">
                    Duração total: {formatDurationMin(totalDurationMin)} ·{" "}
                    {formatCurrencyBRL(totalCents)}
                  </p>

                  {submitError && (
                    <p className="mk-error" role="alert" style={{ marginTop: "1rem" }}>
                      {submitError}
                    </p>
                  )}

                  {barbers.length > 1 && (
                    <>
                      <p className="mk-label">Escolha o barbeiro</p>
                      <div
                        className="flex flex-wrap gap-2"
                        role="group"
                        aria-label="Escolha o barbeiro"
                      >
                        <button
                          type="button"
                          aria-pressed={selectedBarberId === "ANY"}
                          onClick={() => {
                            if (selectedBarberId !== "ANY") {
                              setSubmitError(null);
                              setSelectedTime(null);
                              setSelectedBarberId("ANY");
                            }
                          }}
                          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition ${
                            selectedBarberId === "ANY"
                              ? "border-white bg-[#f2b632] text-black ring-2 ring-[#f2b632]/60 shadow-[0_0_20px_rgba(242,182,50,0.45)]"
                              : "border-[#f2b632]/70 bg-[#f2b632]/20 text-[#ffe399] hover:bg-[#f2b632]/35 hover:text-white"
                          }`}
                        >
                          {selectedBarberId === "ANY" && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                          Sem preferência
                        </button>
                        {barbers.map((barber) => {
                          const isActive = selectedBarberId === barber.id;
                          return (
                            <button
                              key={barber.id}
                              type="button"
                              aria-pressed={isActive}
                              onClick={() => {
                                if (selectedBarberId !== barber.id) {
                                  setSubmitError(null);
                                  setSelectedTime(null);
                                  setSelectedBarberId(barber.id);
                                }
                              }}
                              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition ${
                                isActive
                                  ? "border-white bg-[#f2b632] text-black ring-2 ring-[#f2b632]/70 shadow-[0_0_22px_rgba(242,182,50,0.55)]"
                                  : "border-[#f2b632] bg-[#f2b632]/85 text-black hover:bg-[#f2b632]"
                              }`}
                            >
                              {isActive && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                              <span>{barber.name}</span>
                              {barber.role === "ADMIN" && (
                                <span className="rounded-full bg-black/15 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-black">
                                  Dono
                                </span>
                              )}
                              {barber.avgRating != null && (barber.reviewCount ?? 0) > 0 && (
                                <span
                                  className="inline-flex items-center gap-0.5 rounded-full bg-black/15 px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums text-black"
                                  title={`${barber.avgRating.toFixed(1)} (${barber.reviewCount} ${barber.reviewCount === 1 ? "avaliação" : "avaliações"})`}
                                >
                                  ★ {barber.avgRating.toFixed(1)}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}

                  <p className="mk-label">Próximos 30 dias</p>
                  <div className="mk-days">
                    {dateOptions.map((d) => (
                      <button
                        key={d.dateStr}
                        type="button"
                        disabled={!d.isOpen}
                        aria-pressed={selectedDate === d.dateStr}
                        onClick={() => {
                          setSubmitError(null);
                          setSelectedDate(d.dateStr);
                        }}
                      >
                        <small>{d.dayShort}</small>
                        <strong>{d.dayNum}</strong>
                        <small>{d.isOpen ? d.monthShort : "Fechado"}</small>
                      </button>
                    ))}
                  </div>

                  <p className="mk-label">Horários disponíveis (fuso Palmas/TO)</p>
                  {loadingSlots ? (
                    <p className="mk-empty" role="status">
                      <span className="mk-pole" aria-hidden="true" /> Calculando horários livres...
                    </p>
                  ) : slotsError ? (
                    <p className="mk-error" role="alert">
                      {slotsError}
                    </p>
                  ) : slots.length === 0 ? (
                    <p className="mk-empty">
                      Nenhum horário disponível nesta data. Tente outro dia ou fale conosco pelo
                      WhatsApp.
                    </p>
                  ) : (
                    <div key={`${selectedDate}-${selectedBarberId}`} className="mk-slots">
                      {slots.map((slot, idx) => (
                        <button
                          key={slot.time}
                          type="button"
                          aria-pressed={selectedTime === slot.time}
                          onClick={() => {
                            setSubmitError(null);
                            setSelectedTime(slot.time);
                          }}
                          style={{ animationDelay: `${Math.min(idx * 18, 500)}ms` }}
                        >
                          {slot.time}
                        </button>
                      ))}
                    </div>
                  )}

                  {selectedTime && (
                    <div className="mk-actions">
                      <button
                        type="button"
                        onClick={() => setStep(3)}
                        className="mk-btn mk-btn-solid"
                      >
                        Continuar para Confirmação <ChevronRight className="mk-ico" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {step === 3 && (
                <div key="s3" className="mk-step">
                  <button type="button" onClick={() => setStep(2)} className="mk-link">
                    <ChevronLeft className="mk-ico" aria-hidden="true" /> Horário
                  </button>
                  <h3>Confirme seus dados</h3>
                  <p className="mk-muted">Sem cadastro demorado: apenas seu nome e WhatsApp.</p>

                  <dl className="mk-summary">
                    <div>
                      <dt>Data e Horário</dt>
                      <dd>
                        {selectedDate.split("-").reverse().join("/")} às {selectedTime}
                      </dd>
                    </div>
                    <div>
                      <dt>Profissional</dt>
                      <dd>{selectedBarberLabel}</dd>
                    </div>
                    {selectedServices.map((s) => (
                      <div key={s.id}>
                        <dt>
                          {s.name} ({s.durationMin} min)
                        </dt>
                        <dd>{formatCurrencyBRL(s.priceCents)}</dd>
                      </div>
                    ))}
                    <div className="mk-total">
                      <dt>Total ({formatDurationMin(totalDurationMin)})</dt>
                      <dd>{formatCurrencyBRL(totalCents)}</dd>
                    </div>
                  </dl>

                  {submitError && (
                    <p className="mk-error" role="alert">
                      {submitError}
                    </p>
                  )}

                  <form onSubmit={handleSubmitBooking} className="mk-form">
                    <label>
                      <span>Seu Nome</span>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={80}
                        autoComplete="name"
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        placeholder="Ex: João Carlos"
                      />
                    </label>
                    <label>
                      <span>WhatsApp (com DDD)</span>
                      <input
                        type="tel"
                        required
                        minLength={14}
                        maxLength={15}
                        inputMode="tel"
                        autoComplete="tel"
                        value={clientPhone}
                        onChange={(e) => setClientPhone(maskBrPhoneInput(e.target.value))}
                        placeholder="(63) 90000-0000"
                      />
                    </label>
                    <p className="mk-note">
                      <ShieldCheck className="mk-ico" aria-hidden="true" />
                      Pagamento realizado presencialmente na barbearia. Você receberá um código para
                      consultar ou cancelar online com até {cancelNoticeLabel} de antecedência.
                    </p>
                    <button
                      type="submit"
                      disabled={submitting || isClosed}
                      className="mk-btn mk-btn-solid"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="mk-ico mk-spin" aria-hidden="true" /> Confirmando...
                        </>
                      ) : (
                        <>
                          <Check className="mk-ico" aria-hidden="true" /> Confirmar Agendamento
                        </>
                      )}
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Fidelidade */}
        <section className="mk-section mk-loyalty">
          <Reveal>
            <p className="mk-eyebrow">Fidelidade</p>
            <h2>
              Cada real <em>vira um ponto</em>
            </h2>
            <p className="mk-muted">
              Com a sua conta, cada atendimento concluído soma 1 ponto por R$ 1,00.
            </p>
            <Link href="/perfil" className="mk-btn">
              <User className="mk-ico" aria-hidden="true" /> Criar conta ou entrar
            </Link>
          </Reveal>
        </section>

        {/* Avaliações de Clientes */}
        {recentReviews.length > 0 && (
          <section id="avaliacoes" className="mk-section">
            <Reveal>
              <p className="mk-eyebrow">Avaliações de Clientes</p>
              <h2>
                Quem passa <em>na cadeira</em>
              </h2>
            </Reveal>
            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {recentReviews.slice(0, 6).map((review, idx) => (
                <Reveal key={review.id} delay={(idx % 3) * 80}>
                  <article className="flex h-full flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition hover:border-[#f2b632]/40">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className="flex items-center gap-0.5"
                          aria-label={`Nota ${review.rating} de 5`}
                        >
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`h-4 w-4 ${
                                star <= review.rating
                                  ? "fill-[#f2b632] text-[#f2b632]"
                                  : "text-zinc-600"
                              }`}
                              aria-hidden="true"
                            />
                          ))}
                        </div>
                        <span className="rounded-full border border-[#f2b632]/30 bg-[#f2b632]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#f2b632]">
                          {review.barberName}
                        </span>
                      </div>
                      {review.comment && (
                        <p className="text-sm leading-relaxed text-zinc-200">
                          “{review.comment}”
                        </p>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs">
                      <span className="font-semibold text-white">{review.clientName}</span>
                      <span className="tabular-nums text-zinc-500">
                        {formatShopDateBR(review.createdAt)}
                      </span>
                    </div>
                  </article>
                </Reveal>
              ))}
            </div>
          </section>
        )}

        {/* Localização */}
        <section id="local" className="mk-section mk-local">
          <Reveal>
            <p className="mk-eyebrow">Onde estamos</p>
            <h2>
              Passe <em>na casa</em>
            </h2>
            <p className="mk-address">
              <MapPin className="mk-ico" aria-hidden="true" /> {shop.address}
            </p>
            <ul className="mk-hours">
              {[1, 2, 3, 4, 5, 6, 0].map((dow) => {
                const hour = hoursByDay.get(dow);
                return (
                  <li key={dow}>
                    <span>{DAY_NAMES_PT[dow]}</span>
                    <span>{hour?.isOpen ? `${hour.openTime} – ${hour.closeTime}` : "Fechado"}</span>
                  </li>
                );
              })}
            </ul>
            <div className="mk-actions">
              <a
                href={routeUrl}
                target="_blank"
                rel="noreferrer"
                className="mk-btn mk-btn-solid"
              >
                <Navigation className="mk-ico" aria-hidden="true" /> Abrir rota
              </a>
              <a href={shopWhatsAppUrl} target="_blank" rel="noreferrer" className="mk-btn">
                <MessageCircle className="mk-ico" aria-hidden="true" /> WhatsApp
              </a>
            </div>
            <p className="mk-muted">
              Pagamento na barbearia: {shop.paymentMethodsList.join(", ")}.
            </p>
          </Reveal>
          <Reveal delay={150} className="mk-map">
            <iframe
              title="Mapa da Barbearia MK duCorte"
              src={`https://maps.google.com/maps?q=loc:${shopCoords}&ll=${shopCoords}&z=17&t=m&ie=UTF8&iwloc=B&output=embed`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
            <a
              href={officialMapsUrl}
              target="_blank"
              rel="noreferrer"
              className="mk-map-badge"
            >
              <MapPin className="mk-ico" aria-hidden="true" />
              <span>MK duCorte · Abrir pin exato no Maps</span>
              <ArrowUpRight className="mk-ico" aria-hidden="true" />
            </a>
          </Reveal>
        </section>
        </main>

        {/* Rodapé */}
        <footer className="mk-footer">
          <p className="mk-footer-word">MK duCorte</p>
          <div>
            <a href="#agendar">Agendar</a>
            <Link href="/meus-agendamentos">Meus Agendamentos</Link>
            <Link href="/perfil">Perfil</Link>
            <a href={shopWhatsAppUrl} target="_blank" rel="noreferrer">
              {formatBrPhone(shop.phone)}
            </a>
            <a href={officialMapsUrl} target="_blank" rel="noreferrer">
              Google Maps
            </a>
            <Link href="/privacidade">Privacidade (LGPD)</Link>
          </div>
          <small>© {todayDateStr.slice(0, 4)} Barbearia MK duCorte · Palmas/TO</small>
        </footer>
      </div>
  );
}
