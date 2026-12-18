import { SHOP_TIMEZONE } from "./timezone";

const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function formatCurrencyBRL(cents: number): string {
  return currencyFormatter.format(cents / 100);
}

export function formatDurationMin(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}min`;
}

export function formatShopDateBR(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: SHOP_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

export function formatShopDateLongBR(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: SHOP_TIMEZONE,
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(d);
}

export function formatShopTimeBR(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: SHOP_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

export function buildWhatsAppUrl(phoneNormalized: string, message?: string): string {
  const digits = phoneNormalized.replace(/\D/g, "");
  const phone = digits.startsWith("55") ? digits : `55${digits}`;
  if (!message) {
    return `https://wa.me/${phone}`;
  }
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function buildBarberCancelWhatsAppMessage(params: {
  clientName: string;
  dateStr: string;
  timeStr: string;
  reason: string;
  notes?: string | null;
}): string {
  const { clientName, dateStr, timeStr, reason, notes } = params;
  const extra = notes?.trim() ? ` (${notes.trim()})` : "";
  return `Olá, ${clientName}! Aqui é da Barbearia MK duCorte. Infelizmente tivemos que cancelar seu agendamento do dia ${dateStr} às ${timeStr} devido a: ${reason}${extra}. Pedimos desculpas pelo transtorno! Podemos reagendar para o melhor horário para você?`;
}

export function parseCurrencyInputToCents(raw: string): number {
  const cleaned = raw.replace(/[^\d,.-]/g, "").replace(",", ".");
  const value = Number.parseFloat(cleaned);
  if (Number.isNaN(value) || value < 0) return 0;
  return Math.round(value * 100);
}
