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
  Tag,
  CalendarClock,
  UserX,
  Gift,
  Award,
  User,
  ShoppingBag,
  Minus,
  Star,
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
import { addDaysToDateString, toShopDateString, toShopTimeString } from "@/lib/timezone";

interface ServiceItem {
  id: string;
  name: string;
  priceCents: number;
  durationMin: number;
}

interface ProductOption {
  id: string;
  name: string;
  priceCents: number;
  stockQty: number | null;
}

interface LoyaltyReward {
  id: string;
  name: string;
  description: string | null;
  pointsCost: number;
  discountCents: number;
  isActive: boolean;
  sortOrder: number;
}

interface BarberOption {
  id: string;
  name: string;
  role: "ADMIN" | "BARBER";
  isActive: boolean;
}

interface CurrentBarber {
  id: string;
  name: string;
  role: "ADMIN" | "BARBER";
}

interface AgendaAppointment {
  id: string;
  bookingCode: string;
  barberId?: string | null;
  barberName?: string | null;
  clientName: string;
  clientPhone: string;
  startAt: string;
  endAt: string;
  totalCents: number;
  discountCents?: number;
  discountNote?: string | null;
  totalDurationMin: number;
  status: AppointmentStatus;
  paymentMethod: PaymentMethod | null;
  cancelReason: string | null;
  source: string;
  clientLoyaltyPoints?: number | null;
  clientNoShowCount?: number;
  clientNote?: string | null;
  redeemedRewardId?: string | null;
  redeemedPoints?: number;
  services: Array<{
    id: string;
    serviceId: string | null;
    serviceName: string;
    priceCents: number;
    durationMin: number;
  }>;
  products?: Array<{
    id: string;
    productId?: string | null;
    productName: string;
    unitPriceCents: number;
    quantity: number;
  }>;
}

interface AgendaTimeBlock {
  id: string;
  barberId?: string | null;
  barberName?: string | null;
  startAt: string;
  endAt: string;
  reason: string;
}

function formatCentsToBrlInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

function parseBrlInputToCents(raw: string): number | null {
  const trimmed = raw.trim().replace(/^R\$\s*/i, "");
  if (!trimmed) return null;
  let normalized = trimmed.replace(/\s+/g, "");
  if (normalized.includes(",") && normalized.includes(".")) {
    normalized = normalized.replace(/\./g, "").replace(",", ".");
  } else {
    normalized = normalized.replace(",", ".");
  }
  if (!/^-?\d+(\.\d{0,2})?$/.test(normalized)) {
    return Number.NaN;
  }
  const value = Number.parseFloat(normalized);
  if (!Number.isFinite(value)) return Number.NaN;
  return Math.round(value * 100);
}

function StatusPill({ status }: { status: AppointmentStatus }) {
  const map: Record<AppointmentStatus, string> = {
    CONFIRMED: "bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/30",
    IN_CHAIR: "bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30",
    COMPLETED: "bg-white/10 text-zinc-200 border-white/20",
    CANCELLED_CLIENT: "bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30",
    CANCELLED_BARBER: "bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30",
    NO_SHOW: "border-orange-500/40 bg-orange-500/15 text-orange-300",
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
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [rewards, setRewards] = useState<LoyaltyReward[]>([]);
  const [barbers, setBarbers] = useState<BarberOption[]>([]);
  const [currentBarber, setCurrentBarber] = useState<CurrentBarber | null>(null);
  const [barberFilter, setBarberFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Modals
  const [showWalkIn, setShowWalkIn] = useState(false);
  const [walkInBarberId, setWalkInBarberId] = useState("");
  const [walkInName, setWalkInName] = useState("");
  const [walkInPhone, setWalkInPhone] = useState("");
  const [walkInDate, setWalkInDate] = useState(initialDate);
  const [walkInTime, setWalkInTime] = useState("10:00");
  const [walkInServices, setWalkInServices] = useState<string[]>([]);
  const [walkInOverlapWarning, setWalkInOverlapWarning] = useState(false);
  const [walkInError, setWalkInError] = useState<string | null>(null);
  const [walkInSaving, setWalkInSaving] = useState(false);

  const [showBlockModal, setShowBlockModal] = useState(false);
  const [blockBarberId, setBlockBarberId] = useState("");
  const [blockDate, setBlockDate] = useState(initialDate);
  const [blockStart, setBlockStart] = useState("12:00");
  const [blockEnd, setBlockEnd] = useState("13:00");
  const [blockReason, setBlockReason] = useState("Almoço");
  const [blockError, setBlockError] = useState<string | null>(null);
  const [blockSaving, setBlockSaving] = useState(false);

  const [checkoutTarget, setCheckoutTarget] = useState<AgendaAppointment | null>(null);
  const [checkoutServiceIds, setCheckoutServiceIds] = useState<string[]>([]);
  const [checkoutProducts, setCheckoutProducts] = useState<Record<string, number>>({});
  const [checkoutPayment, setCheckoutPayment] = useState<PaymentMethod>("PIX");
  const [checkoutDiscountMode, setCheckoutDiscountMode] = useState<"discount" | "final">("discount");
  const [checkoutDiscountInput, setCheckoutDiscountInput] = useState("");
  const [checkoutFinalInput, setCheckoutFinalInput] = useState("");
  const [checkoutDiscountNote, setCheckoutDiscountNote] = useState("");
  const [selectedRewardId, setSelectedRewardId] = useState<string | null>(null);
  const [cashReceivedInput, setCashReceivedInput] = useState("");
  const [checkoutSaving, setCheckoutSaving] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Standalone product sale modal
  const [showProductSaleModal, setShowProductSaleModal] = useState(false);
  const [saleProductId, setSaleProductId] = useState("");
  const [saleQuantity, setSaleQuantity] = useState(1);
  const [salePayment, setSalePayment] = useState<PaymentMethod>("PIX");
  const [saleBarberId, setSaleBarberId] = useState("");
  const [saleClientName, setSaleClientName] = useState("");
  const [saleSaving, setSaleSaving] = useState(false);
  const [saleError, setSaleError] = useState<string | null>(null);
  const [saleSuccessMsg, setSaleSuccessMsg] = useState<string | null>(null);

  const [rescheduleTarget, setRescheduleTarget] = useState<AgendaAppointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(initialDate);
  const [rescheduleTime, setRescheduleTime] = useState("10:00");
  const [rescheduleConflict, setRescheduleConflict] = useState(false);
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);
  const [rescheduleSaving, setRescheduleSaving] = useState(false);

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

  const isOwner = currentBarber?.role === "ADMIN";

  const loadAgenda = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ view, date });
      if (barberFilter !== "ALL") {
        params.set("barberId", barberFilter);
      }
      const res = await fetch(`/api/admin/agenda?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setAppointments(data.appointments ?? []);
        setTimeBlocks(data.timeBlocks ?? []);
        setServices(data.services ?? []);
        setProducts(data.products ?? []);
        setRewards(data.rewards ?? []);
        setBarbers(data.barbers ?? []);
        setCurrentBarber(data.currentBarber ?? null);
        setIsEmergencyClosed(
          Boolean(data.settings?.isEmergencyClosed ?? data.isEmergencyClosed)
        );
        setEmergencyReason(
          data.settings?.emergencyReason ?? data.emergencyReason ?? null
        );
        setRangeInfo({ startDate: data.startDate, endDate: data.endDate });
      }
    } finally {
      setLoading(false);
    }
  }, [view, date, barberFilter]);

  useEffect(() => {
    loadAgenda();
  }, [loadAgenda]);

  const navigate = (dir: -1 | 1) => {
    setDate((prev) => addDaysToDateString(prev, view === "week" ? dir * 7 : dir));
  };

  const handleStatusChange = async (id: string, status: "IN_CHAIR" | "CONFIRMED" | "NO_SHOW") => {
    const res = await fetch(`/api/admin/appointments/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      loadAgenda();
    }
  };

  const handleMarkNoShow = async (appt: AgendaAppointment) => {
    const confirmed = window.confirm(
      `Confirmar que ${appt.clientName} faltou ao horário de ${formatShopTimeBR(appt.startAt)}? Isso marcará o agendamento como "Faltou" (No-Show).`
    );
    if (!confirmed) return;
    await handleStatusChange(appt.id, "NO_SHOW");
  };

  const handleOpenReschedule = (appt: AgendaAppointment) => {
    const startDateObj = new Date(appt.startAt);
    setRescheduleTarget(appt);
    setRescheduleDate(toShopDateString(startDateObj));
    setRescheduleTime(toShopTimeString(startDateObj));
    setRescheduleConflict(false);
    setRescheduleError(null);
  };

  const handleRescheduleSubmit = async (e: React.FormEvent, allowOverlap = false) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    setRescheduleSaving(true);
    setRescheduleError(null);
    try {
      const res = await fetch(`/api/admin/appointments/${rescheduleTarget.id}/reschedule`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: rescheduleDate,
          time: rescheduleTime,
          allowOverlap,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409 && data.hasConflict) {
          setRescheduleConflict(true);
        }
        setRescheduleError(data.error ?? "Erro ao reagendar horário.");
        return;
      }
      setRescheduleTarget(null);
      setRescheduleConflict(false);
      loadAgenda();
    } catch {
      setRescheduleError("Erro de conexão ao reagendar.");
    } finally {
      setRescheduleSaving(false);
    }
  };

  const handleOpenCheckout = (appt: AgendaAppointment) => {
    setCheckoutTarget(appt);
    const ids = appt.services.map((s) => s.serviceId).filter((id): id is string => Boolean(id));
    setCheckoutServiceIds(ids.length > 0 ? ids : services[0] ? [services[0].id] : []);
    setCheckoutProducts({});
    setCheckoutPayment("PIX");
    setCheckoutDiscountMode("discount");
    setCheckoutDiscountInput("");
    setCheckoutFinalInput("");
    setCheckoutDiscountNote("");
    setSelectedRewardId(null);
    setCashReceivedInput("");
    setCheckoutError(null);
  };

  const handleConfirmCheckout = async () => {
    if (!checkoutTarget || checkoutDiscountValidationError) return;
    setCheckoutSaving(true);
    setCheckoutError(null);
    try {
      const selectedProductsPayload = Object.entries(checkoutProducts)
        .filter(([, qty]) => qty > 0)
        .map(([productId, quantity]) => ({ productId, quantity }));

      const res = await fetch(`/api/admin/appointments/${checkoutTarget.id}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceIds: checkoutServiceIds,
          products: selectedProductsPayload,
          paymentMethod: checkoutPayment,
          discountCents: checkoutDiscountCents,
          discountNote:
            checkoutDiscountCents > 0 && checkoutDiscountNote.trim()
              ? checkoutDiscountNote.trim()
              : null,
          redeemedRewardId: selectedRewardId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCheckoutError(data.error ?? "Erro ao fechar comanda.");
        return;
      }
      setCheckoutTarget(null);
      loadAgenda();
    } catch {
      setCheckoutError("Erro de conexão ao fechar comanda.");
    } finally {
      setCheckoutSaving(false);
    }
  };

  const handleOpenProductSale = () => {
    const firstAvailable =
      products.find((p) => p.stockQty === null || p.stockQty > 0) ?? products[0];
    setSaleProductId(firstAvailable?.id ?? "");
    setSaleQuantity(1);
    setSalePayment("PIX");
    setSaleBarberId(
      barberFilter !== "ALL"
        ? barberFilter
        : currentBarber?.id ?? barbers[0]?.id ?? ""
    );
    setSaleClientName("");
    setSaleError(null);
    setShowProductSaleModal(true);
  };

  const handleProductSaleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saleProductId) {
      setSaleError("Selecione um produto.");
      return;
    }
    const chosenProduct = products.find((p) => p.id === saleProductId);
    if (
      chosenProduct &&
      chosenProduct.stockQty !== null &&
      saleQuantity > chosenProduct.stockQty
    ) {
      setSaleError(`Estoque insuficiente. Disponível: ${chosenProduct.stockQty} un.`);
      return;
    }

    setSaleSaving(true);
    setSaleError(null);
    try {
      const payload: Record<string, unknown> = {
        productId: saleProductId,
        quantity: saleQuantity,
        paymentMethod: salePayment,
      };
      if (isOwner && saleBarberId) {
        payload.barberId = saleBarberId;
      }
      if (saleClientName.trim()) {
        payload.clientName = saleClientName.trim();
      }

      const res = await fetch("/api/admin/product-sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaleError(data.error ?? "Erro ao registrar venda de produto.");
        return;
      }
      setShowProductSaleModal(false);
      setSaleSuccessMsg(
        chosenProduct
          ? `Venda registrada: ${saleQuantity}x ${chosenProduct.name} (${formatCurrencyBRL(
              chosenProduct.priceCents * saleQuantity
            )}).`
          : "Venda de produto registrada com sucesso!"
      );
      loadAgenda();
    } catch {
      setSaleError("Erro de conexão ao registrar venda.");
    } finally {
      setSaleSaving(false);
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
          ...(isOwner && walkInBarberId ? { barberId: walkInBarberId } : {}),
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
          ...(isOwner && blockBarberId ? { barberId: blockBarberId } : {}),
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

  const checkoutServicesSubtotalCents = services
    .filter((s) => checkoutServiceIds.includes(s.id))
    .reduce((acc, s) => acc + s.priceCents, 0);

  const checkoutProductsSubtotalCents = products.reduce((acc, p) => {
    const qty = checkoutProducts[p.id] ?? 0;
    return acc + (qty > 0 ? p.priceCents * qty : 0);
  }, 0);

  const checkoutSubtotalCents =
    checkoutServicesSubtotalCents + checkoutProductsSubtotalCents;

  let checkoutDiscountCents = 0;
  let checkoutTotalCents = checkoutSubtotalCents;
  let checkoutDiscountValidationError: string | null = null;

  if (checkoutDiscountMode === "discount") {
    const parsed = parseBrlInputToCents(checkoutDiscountInput);
    if (parsed !== null) {
      if (Number.isNaN(parsed)) {
        checkoutDiscountValidationError = "Informe um valor de desconto válido (ex: 10,00).";
      } else if (parsed < 0) {
        checkoutDiscountValidationError = "O desconto não pode ser negativo.";
      } else if (parsed > checkoutSubtotalCents) {
        checkoutDiscountValidationError = "O desconto não pode ser maior que o subtotal da comanda.";
      } else {
        checkoutDiscountCents = parsed;
        checkoutTotalCents = checkoutSubtotalCents - parsed;
      }
    }
  } else {
    const parsed = parseBrlInputToCents(checkoutFinalInput);
    if (parsed !== null) {
      if (Number.isNaN(parsed)) {
        checkoutDiscountValidationError = "Informe um valor combinado válido (ex: 50,00).";
      } else if (parsed < 0) {
        checkoutDiscountValidationError = "O valor combinado não pode ser negativo.";
      } else if (parsed > checkoutSubtotalCents) {
        checkoutDiscountValidationError =
          "O valor combinado não pode ser maior que o subtotal dos serviços.";
      } else {
        checkoutTotalCents = parsed;
        checkoutDiscountCents = checkoutSubtotalCents - parsed;
      }
    }
  }

  const cashReceivedCents =
    checkoutPayment === "CASH" ? parseBrlInputToCents(cashReceivedInput) : null;
  const cashChangeCents =
    cashReceivedCents !== null && !Number.isNaN(cashReceivedCents)
      ? cashReceivedCents - checkoutTotalCents
      : null;

  const handleDiscountInputChange = (raw: string) => {
    setSelectedRewardId(null);
    setCheckoutDiscountMode("discount");
    setCheckoutDiscountInput(raw);
    const parsed = parseBrlInputToCents(raw);
    if (parsed === null) {
      setCheckoutFinalInput("");
    } else if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= checkoutSubtotalCents) {
      setCheckoutFinalInput(formatCentsToBrlInput(checkoutSubtotalCents - parsed));
    } else {
      setCheckoutFinalInput("");
    }
  };

  const handleFinalInputChange = (raw: string) => {
    setSelectedRewardId(null);
    setCheckoutDiscountMode("final");
    setCheckoutFinalInput(raw);
    const parsed = parseBrlInputToCents(raw);
    if (parsed === null) {
      setCheckoutDiscountInput("");
    } else if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= checkoutSubtotalCents) {
      const diff = checkoutSubtotalCents - parsed;
      setCheckoutDiscountInput(diff > 0 ? formatCentsToBrlInput(diff) : "");
    } else {
      setCheckoutDiscountInput("");
    }
  };

  const handleClearDiscount = () => {
    setSelectedRewardId(null);
    setCheckoutDiscountMode("discount");
    setCheckoutDiscountInput("");
    setCheckoutFinalInput("");
    setCheckoutDiscountNote("");
  };

  const handleToggleReward = (reward: LoyaltyReward) => {
    if (selectedRewardId === reward.id) {
      setSelectedRewardId(null);
      setCheckoutDiscountMode("discount");
      setCheckoutDiscountInput("");
      setCheckoutFinalInput("");
      setCheckoutDiscountNote("");
      return;
    }

    const appliedDiscount = Math.min(reward.discountCents, checkoutSubtotalCents);
    setSelectedRewardId(reward.id);
    setCheckoutDiscountMode("discount");
    setCheckoutDiscountInput(appliedDiscount > 0 ? formatCentsToBrlInput(appliedDiscount) : "");
    setCheckoutFinalInput(formatCentsToBrlInput(Math.max(0, checkoutSubtotalCents - appliedDiscount)));
    setCheckoutDiscountNote(`Resgate Fidelidade: ${reward.name}`);
  };

  const syncCheckoutDiscountForSubtotal = (nextSubtotal: number) => {
    if (selectedRewardId) {
      const reward = rewards.find((r) => r.id === selectedRewardId);
      if (reward) {
        const appliedDiscount = Math.min(reward.discountCents, nextSubtotal);
        setCheckoutDiscountMode("discount");
        setCheckoutDiscountInput(appliedDiscount > 0 ? formatCentsToBrlInput(appliedDiscount) : "");
        setCheckoutFinalInput(formatCentsToBrlInput(Math.max(0, nextSubtotal - appliedDiscount)));
        return;
      }
    }

    if (checkoutDiscountMode === "discount") {
      const parsed = parseBrlInputToCents(checkoutDiscountInput);
      if (parsed !== null && !Number.isNaN(parsed) && parsed >= 0 && parsed <= nextSubtotal) {
        setCheckoutFinalInput(formatCentsToBrlInput(nextSubtotal - parsed));
      } else if (parsed !== null) {
        setCheckoutFinalInput("");
      }
    } else {
      const parsed = parseBrlInputToCents(checkoutFinalInput);
      if (parsed !== null && !Number.isNaN(parsed) && parsed >= 0 && parsed <= nextSubtotal) {
        const diff = nextSubtotal - parsed;
        setCheckoutDiscountInput(diff > 0 ? formatCentsToBrlInput(diff) : "");
      } else if (parsed !== null) {
        setCheckoutDiscountInput("");
      }
    }
  };

  const handleToggleCheckoutService = (serviceId: string, checked: boolean) => {
    const nextIds = checked
      ? checkoutServiceIds.filter((id) => id !== serviceId)
      : [...checkoutServiceIds, serviceId];
    setCheckoutServiceIds(nextIds);
    const nextServicesSubtotal = services
      .filter((s) => nextIds.includes(s.id))
      .reduce((acc, s) => acc + s.priceCents, 0);
    syncCheckoutDiscountForSubtotal(nextServicesSubtotal + checkoutProductsSubtotalCents);
  };

  const handleCheckoutProductQtyChange = (product: ProductOption, delta: number) => {
    const currentQty = checkoutProducts[product.id] ?? 0;
    const maxQty = product.stockQty !== null ? product.stockQty : 99;
    const nextQty = Math.max(0, Math.min(maxQty, currentQty + delta));
    if (nextQty === currentQty) return;

    const nextProductsMap = { ...checkoutProducts, [product.id]: nextQty };
    if (nextQty === 0) {
      delete nextProductsMap[product.id];
    }
    setCheckoutProducts(nextProductsMap);

    const nextProductsSubtotal = products.reduce((acc, p) => {
      const qty = nextProductsMap[p.id] ?? 0;
      return acc + (qty > 0 ? p.priceCents * qty : 0);
    }, 0);
    syncCheckoutDiscountForSubtotal(checkoutServicesSubtotalCents + nextProductsSubtotal);
  };

  const activeRewards = rewards.filter((r) => r.isActive);

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f2b632]">
            Operação
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-white">Agenda</h1>
          <p className="text-xs text-zinc-300">
            Gerencie atendimentos, encaixes, bloqueios e fechamentos de comanda.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setWalkInDate(date);
              setWalkInBarberId(
                barberFilter !== "ALL"
                  ? barberFilter
                  : currentBarber?.id ?? barbers[0]?.id ?? ""
              );
              setWalkInOverlapWarning(false);
              setWalkInError(null);
              setShowWalkIn(true);
            }}
            className="mk-btn-gold inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-5 text-xs font-bold uppercase tracking-wider"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Novo Encaixe
          </button>
          <button
            type="button"
            onClick={handleOpenProductSale}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#f2b632]/50 bg-black/70 px-4 text-xs font-semibold uppercase tracking-wider text-zinc-100 transition hover:border-[#f2b632] hover:bg-[#f2b632]/15"
          >
            <ShoppingBag className="h-4 w-4 text-[#f2b632]" aria-hidden="true" />
            + Venda Produto
          </button>
          <button
            type="button"
            onClick={() => {
              setBlockDate(date);
              setBlockBarberId(
                barberFilter !== "ALL"
                  ? barberFilter
                  : currentBarber?.id ?? barbers[0]?.id ?? ""
              );
              setBlockError(null);
              setShowBlockModal(true);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#f2b632]/50 bg-black/70 px-4 text-xs font-semibold uppercase tracking-wider text-zinc-100 transition hover:border-[#f2b632] hover:bg-[#f2b632]/15"
          >
            <Ban className="h-4 w-4 text-[#f2b632]" aria-hidden="true" />
            Bloquear Horário
          </button>
          {isOwner && (
            <button
              type="button"
              onClick={() => {
                if (isEmergencyClosed) {
                  handleToggleEmergency(false);
                } else {
                  setShowEmergencyModal(true);
                }
              }}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 text-xs font-semibold uppercase tracking-wider transition ${
                isEmergencyClosed
                  ? "border-[#22C55E]/40 bg-[#22C55E]/15 text-[#22C55E] hover:bg-[#22C55E]/25"
                  : "border-[#EF4444]/40 bg-[#EF4444]/15 text-[#EF4444] hover:bg-[#EF4444]/25"
              }`}
            >
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              {isEmergencyClosed ? "Reabrir Barbearia" : "Fechar por Imprevisto"}
            </button>
          )}
        </div>
      </div>

      {/* Standalone Product Sale Success Banner */}
      {saleSuccessMsg && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#22C55E]/40 bg-[#22C55E]/10 px-4 py-3 text-xs text-green-200">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 shrink-0 text-[#22C55E]" aria-hidden="true" />
            <span className="font-semibold">{saleSuccessMsg}</span>
          </div>
          <button
            type="button"
            aria-label="Fechar aviso"
            onClick={() => setSaleSuccessMsg(null)}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-green-200/80 hover:bg-[#22C55E]/20 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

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
          {isOwner && (
            <button
              type="button"
              disabled={emergencySaving}
              onClick={() => handleToggleEmergency(false)}
              className="min-h-[40px] rounded-xl bg-[#22C55E] px-4 text-xs font-bold text-[#09090B]"
            >
              Reabrir Agora
            </button>
          )}
        </div>
      )}

      {/* Navigation & Filters */}
      <div className="mk-card-glass flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-full border border-white/15 bg-black/70 p-1">
            {(["day", "week"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={`min-h-[36px] rounded-full px-4 text-xs font-bold uppercase tracking-wider transition ${
                  view === v
                    ? "bg-[#f2b632] text-black shadow-[0_0_16px_rgba(242,182,50,0.3)]"
                    : "text-zinc-300 hover:text-white"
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
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/70 text-zinc-200 transition hover:border-[#f2b632] hover:text-[#f2b632]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setDate(initialDate)}
              className="min-h-[40px] rounded-full border border-white/15 bg-black/70 px-3.5 text-xs font-semibold text-zinc-200 transition hover:border-[#f2b632] hover:text-[#f2b632]"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => navigate(1)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/70 text-zinc-200 transition hover:border-[#f2b632] hover:text-[#f2b632]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-[#f2b632] tabular-nums">
            {view === "day"
              ? date.split("-").reverse().join("/")
              : `${rangeInfo.startDate.split("-").reverse().join("/")} – ${rangeInfo.endDate.split("-").reverse().join("/")}`}
          </span>
          {isOwner && barbers.length > 0 && (
            <select
              aria-label="Filtrar por barbeiro"
              value={barberFilter}
              onChange={(e) => setBarberFilter(e.target.value)}
              className="min-h-[40px] rounded-xl border border-[#f2b632]/40 bg-black/80 px-3 text-xs font-semibold text-zinc-100 focus:border-[#f2b632] focus:outline-none"
            >
              <option value="ALL">Todos os barbeiros</option>
              {barbers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}{!b.isActive ? " (Pausado)" : ""}
                </option>
              ))}
            </select>
          )}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-[40px] rounded-xl border border-white/15 bg-black/80 px-3 text-xs font-medium text-zinc-100 focus:outline-none"
          >
            <option value="ALL">Todos os status</option>
            <option value="CONFIRMED">Confirmados</option>
            <option value="IN_CHAIR">Na cadeira</option>
            <option value="COMPLETED">Concluídos</option>
            <option value="NO_SHOW">Faltou (No-Show)</option>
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
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-amber-200">{b.reason}</p>
                    {isOwner && barberFilter === "ALL" && b.barberName && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/30 bg-black/40 px-2 py-0.5 text-[10px] font-semibold text-amber-100">
                        <User className="h-2.5 w-2.5" aria-hidden="true" />
                        {b.barberName}
                      </span>
                    )}
                  </div>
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
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#242428] bg-[#111113]/75 py-16 text-sm text-zinc-400">
          <Loader2 className="h-5 w-5 animate-spin text-white" />
          Carregando agenda...
        </div>
      ) : filteredAppointments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#242428] bg-[#111113]/60 p-12 text-center space-y-1">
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
              className="mk-card-glass rounded-2xl border border-l-4 border-l-[#f2b632] p-4 sm:p-5 space-y-3.5 transition hover:border-[#f2b632]/60"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex flex-col items-center justify-center rounded-xl border border-[#f2b632]/30 bg-black/75 px-3 py-2 min-w-[74px] tabular-nums">
                    <span className="text-base font-extrabold text-[#f2b632]">
                      {formatShopTimeBR(appt.startAt)}
                    </span>
                    <span className="text-[10px] text-zinc-300">
                      {view === "week"
                        ? formatShopDateBR(appt.startAt).slice(0, 5)
                        : formatDurationMin(appt.totalDurationMin)}
                    </span>
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-white text-base">{appt.clientName}</h3>
                      <StatusPill status={appt.status} />
                      {isOwner && barberFilter === "ALL" && appt.barberName && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-zinc-200">
                          <User className="h-2.5 w-2.5 text-[#f2b632]" aria-hidden="true" />
                          {appt.barberName}
                        </span>
                      )}
                      <span className="font-mono text-[11px] text-[#f2b632]/85">{appt.bookingCode}</span>
                      {appt.clientNoShowCount && appt.clientNoShowCount > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/40 bg-orange-500/15 px-2 py-0.5 text-[10px] font-semibold text-orange-300 tabular-nums">
                          ⚠ {appt.clientNoShowCount} falta(s)
                        </span>
                      ) : null}
                      {appt.redeemedPoints && appt.redeemedPoints > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#f2b632]/40 bg-[#f2b632]/15 px-2 py-0.5 text-[10px] font-semibold text-[#f2b632] tabular-nums">
                          <Gift className="h-2.5 w-2.5" aria-hidden="true" />
                          Resgate: -{appt.redeemedPoints} pts
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-zinc-300 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                        {formatBrPhone(appt.clientPhone)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                        {formatShopTimeBR(appt.startAt)} – {formatShopTimeBR(appt.endAt)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-zinc-200">
                      {appt.services.map((s) => s.serviceName).join(" + ")}
                    </p>
                    {appt.products && appt.products.length > 0 && (
                      <p className="mt-1 flex items-center gap-1.5 text-[11px] text-[#f2b632]/90">
                        <ShoppingBag className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>
                          Produtos:{" "}
                          {appt.products
                            .map((p) => `${p.quantity}x ${p.productName}`)
                            .join(" · ")}
                        </span>
                      </p>
                    )}
                    {appt.clientNote && (
                      <div className="mt-1.5">
                        <span
                          title={appt.clientNote}
                          className="inline-flex max-w-full items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-200"
                        >
                          <span className="truncate">✂ {appt.clientNote}</span>
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="text-right tabular-nums">
                  <p className="text-lg font-extrabold text-[#f2b632]">
                    {formatCurrencyBRL(appt.totalCents)}
                  </p>
                  {appt.discountCents && appt.discountCents > 0 ? (
                    <div className="mt-0.5 flex flex-col items-end gap-0.5">
                      <span
                        title={appt.discountNote ?? undefined}
                        className="inline-flex items-center gap-1 rounded-full border border-[#22C55E]/30 bg-[#22C55E]/10 px-2 py-0.5 text-[10px] font-semibold text-[#22C55E]"
                      >
                        <Tag className="h-2.5 w-2.5" />
                        Desconto: -{formatCurrencyBRL(appt.discountCents)}
                      </span>
                      {appt.discountNote && (
                        <span className="max-w-[180px] truncate text-[10px] text-zinc-400">
                          {appt.discountNote}
                        </span>
                      )}
                    </div>
                  ) : null}
                  {appt.paymentMethod && (
                    <span className="mt-0.5 flex items-center justify-end gap-1 text-[11px] font-medium text-[#22C55E]">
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
              <div className="flex flex-wrap items-center gap-2 border-t border-[#242428] pt-3">
                {appt.status === "CONFIRMED" && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleStatusChange(appt.id, "IN_CHAIR")}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-3.5 text-xs font-bold text-[#F59E0B] hover:bg-[#F59E0B]/25"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Na Cadeira
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenReschedule(appt)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#f2b632]/40 bg-[#f2b632]/10 px-3.5 text-xs font-semibold text-[#f2b632] hover:bg-[#f2b632]/20"
                    >
                      <CalendarClock className="h-3.5 w-3.5" />
                      Reagendar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMarkNoShow(appt)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-orange-500/40 bg-orange-500/15 px-3.5 text-xs font-semibold text-orange-300 hover:bg-orange-500/25"
                    >
                      <UserX className="h-3.5 w-3.5" />
                      Faltou
                    </button>
                  </>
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

                {appt.status === "CONFIRMED" ? (
                  <a
                    href={buildWhatsAppUrl(
                      appt.clientPhone,
                      `Fala ${appt.clientName}! Passando pra confirmar seu horário ${formatShopDateBR(appt.startAt)} às ${formatShopTimeBR(appt.startAt)}${appt.barberName ? ` com ${appt.barberName}` : ""} na Barbearia MK duCorte. Tudo certo?`
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/15 px-3.5 text-xs font-bold text-[#22C55E] transition hover:bg-[#22C55E]/25"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Confirmar
                  </a>
                ) : appt.status === "COMPLETED" ? (
                  <a
                    href={buildWhatsAppUrl(
                      appt.clientPhone,
                      `Valeu pela preferência, ${appt.clientName}! Se curtiu o atendimento${appt.barberName ? ` com ${appt.barberName}` : ""} na MK duCorte, avalia a gente em 10 segundos: https://mk-ducorte12.vercel.app/meus-agendamentos`
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#f2b632]/35 bg-[#f2b632]/10 px-3.5 text-xs font-semibold text-[#f2b632] transition hover:bg-[#f2b632]/20"
                  >
                    <Star className="h-3.5 w-3.5" aria-hidden="true" />
                    Pedir avaliação
                  </a>
                ) : (
                  <a
                    href={buildWhatsAppUrl(
                      appt.clientPhone,
                      `Olá ${appt.clientName}, aqui é da Barbearia MK duCorte sobre seu horário de ${formatShopDateBR(appt.startAt)} às ${formatShopTimeBR(appt.startAt)}.`
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#242428] bg-[#18181B] px-3 text-xs font-semibold text-zinc-300 transition hover:border-[#22C55E]/50 hover:text-[#22C55E]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    WhatsApp
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* MODAL: Novo Encaixe */}
      {showWalkIn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[#242428] bg-[#111113] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Novo Encaixe Manual</h2>
              <button
                type="button"
                onClick={() => setShowWalkIn(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-[#18181B] hover:text-white"
              >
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
              {isOwner && barbers.length > 0 && (
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Barbeiro
                  </label>
                  <select
                    value={walkInBarberId}
                    onChange={(e) => setWalkInBarberId(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-[#f2b632] focus:outline-none"
                  >
                    {barbers.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}{!b.isActive ? " (Pausado)" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Data
                  </label>
                  <input
                    type="date"
                    required
                    value={walkInDate}
                    onChange={(e) => setWalkInDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Horário
                  </label>
                  <input
                    type="time"
                    required
                    value={walkInTime}
                    onChange={(e) => setWalkInTime(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Nome do Cliente
                </label>
                <input
                  type="text"
                  required
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  placeholder="Ex: Carlos Eduardo"
                  className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  WhatsApp
                </label>
                <input
                  type="tel"
                  required
                  value={walkInPhone}
                  onChange={(e) => setWalkInPhone(maskBrPhoneInput(e.target.value))}
                  placeholder="(63) 99999-9999"
                  className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Serviços
                </label>
                <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-[#242428] bg-[#18181B] p-2.5">
                  {services.map((s) => {
                    const checked = walkInServices.includes(s.id);
                    return (
                      <label
                        key={s.id}
                        className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-xs hover:bg-[#111113]"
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
                            className="accent-white"
                          />
                          {s.name} ({s.durationMin}m)
                        </span>
                        <span className="font-semibold text-white tabular-nums">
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
                className="mk-btn-gold w-full min-h-[46px] rounded-full text-xs font-bold uppercase tracking-wider disabled:opacity-50"
              >
                {walkInSaving ? "Salvando..." : "Salvar Encaixe"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Bloquear Horário */}
      {showBlockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#242428] bg-[#111113] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Bloquear Horário</h2>
              <button
                type="button"
                onClick={() => setShowBlockModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-[#18181B] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {blockError && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200">
                {blockError}
              </div>
            )}
            <form onSubmit={handleBlockSubmit} className="space-y-3.5">
              {isOwner && barbers.length > 0 && (
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Barbeiro
                  </label>
                  <select
                    value={blockBarberId}
                    onChange={(e) => setBlockBarberId(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-[#f2b632] focus:outline-none"
                  >
                    {barbers.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}{!b.isActive ? " (Pausado)" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Data
                </label>
                <input
                  type="date"
                  required
                  value={blockDate}
                  onChange={(e) => setBlockDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-white focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Início
                  </label>
                  <input
                    type="time"
                    required
                    value={blockStart}
                    onChange={(e) => setBlockStart(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Fim
                  </label>
                  <input
                    type="time"
                    required
                    value={blockEnd}
                    onChange={(e) => setBlockEnd(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-white focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Motivo
                </label>
                <input
                  type="text"
                  required
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  placeholder="Ex: Almoço, Folga, Compromisso"
                  className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={blockSaving}
                className="w-full min-h-[46px] rounded-xl bg-[#F59E0B] text-sm font-bold text-[#09090B] transition hover:bg-amber-400 disabled:opacity-50"
              >
                {blockSaving ? "Bloqueando..." : "Confirmar Bloqueio"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Fechamento de Comanda (Checkout) */}
      {checkoutTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[#242428] bg-[#111113] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">Fechar Comanda</h2>
                <p className="text-xs text-zinc-400">
                  {checkoutTarget.clientName} · {checkoutTarget.bookingCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutTarget(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-[#18181B] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {checkoutError && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200">
                {checkoutError}
              </div>
            )}

            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Conferir / Ajustar Serviços
              </p>
              <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-[#242428] bg-[#18181B] p-2.5">
                {services.map((s) => {
                  const checked = checkoutServiceIds.includes(s.id);
                  return (
                    <label
                      key={s.id}
                      className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-2 text-xs hover:bg-[#111113]"
                    >
                      <span className="flex items-center gap-2 text-zinc-200">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleCheckoutService(s.id, checked)}
                          className="accent-white"
                        />
                        {s.name}
                      </span>
                      <span className="font-semibold text-white tabular-nums">
                        {formatCurrencyBRL(s.priceCents)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {products.length > 0 && (
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Produtos Vendidos (Opcional)
                </p>
                <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-[#242428] bg-[#18181B] p-2.5">
                  {products.map((p) => {
                    const qty = checkoutProducts[p.id] ?? 0;
                    const outOfStock = p.stockQty !== null && p.stockQty <= 0;
                    const atMax = p.stockQty !== null && qty >= p.stockQty;
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-[#111113]"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-zinc-200 truncate">{p.name}</p>
                          <p className="text-[11px] text-zinc-400 tabular-nums">
                            <span className="font-semibold text-[#f2b632]">
                              {formatCurrencyBRL(p.priceCents)}
                            </span>
                            <span className="mx-1 text-zinc-600">·</span>
                            {outOfStock
                              ? "Sem estoque"
                              : p.stockQty !== null
                                ? `Estoque: ${p.stockQty} un.`
                                : "Ilimitado"}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={qty <= 0}
                            onClick={() => handleCheckoutProductQtyChange(p, -1)}
                            aria-label={`Remover 1 ${p.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#111113] text-zinc-200 transition hover:border-[#f2b632] hover:text-[#f2b632] disabled:opacity-35"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center text-xs font-bold text-white tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            disabled={outOfStock || atMax}
                            onClick={() => handleCheckoutProductQtyChange(p, 1)}
                            aria-label={`Adicionar 1 ${p.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#111113] text-zinc-200 transition hover:border-[#f2b632] hover:text-[#f2b632] disabled:opacity-35"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Método de Pagamento (Obrigatório)
              </p>
              <div className="grid grid-cols-2 gap-2">
                {PAYMENT_METHODS.map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => {
                      setCheckoutPayment(method);
                      if (method !== "CASH") setCashReceivedInput("");
                    }}
                    className={`min-h-[44px] rounded-xl border px-3 text-xs font-bold transition ${
                      checkoutPayment === method
                        ? "border-[#f2b632] bg-[#f2b632] text-black shadow-[0_0_16px_rgba(242,182,50,0.3)]"
                        : "border-white/15 bg-black/75 text-zinc-200 hover:border-[#f2b632]/60 hover:text-white"
                    }`}
                  >
                    {PAYMENT_METHOD_LABELS[method]}
                  </button>
                ))}
              </div>
            </div>

            {/* Calculadora de Troco (Dinheiro) */}
            {checkoutPayment === "CASH" && checkoutTotalCents > 0 && (
              <div className="space-y-2.5 rounded-xl border border-[#f2b632]/35 bg-[#f2b632]/5 p-3.5 tabular-nums">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#f2b632]">
                    Troco (Dinheiro)
                  </p>
                  {cashReceivedInput && (
                    <button
                      type="button"
                      onClick={() => setCashReceivedInput("")}
                      className="text-[11px] font-semibold text-zinc-400 hover:text-white underline underline-offset-2"
                    >
                      Limpar
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex-1 min-w-[140px]">
                    <label className="mb-1 block text-[11px] text-zinc-400">
                      Valor entregue pelo cliente (R$)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={cashReceivedInput}
                      onChange={(e) => setCashReceivedInput(e.target.value)}
                      placeholder="Ex: 100,00"
                      className="w-full min-h-[42px] rounded-xl border border-[#242428] bg-[#111113] px-3 text-sm text-white placeholder:text-zinc-600 focus:border-[#f2b632] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-end gap-1.5 pt-4">
                    {[5000, 10000, 20000].map((billCents) => (
                      <button
                        key={billCents}
                        type="button"
                        onClick={() => setCashReceivedInput(formatCentsToBrlInput(billCents))}
                        className="min-h-[42px] rounded-xl border border-[#f2b632]/40 bg-[#111113] px-2.5 text-xs font-bold text-[#f2b632] transition hover:bg-[#f2b632] hover:text-black"
                      >
                        R$ {billCents / 100}
                      </button>
                    ))}
                  </div>
                </div>

                {cashReceivedCents !== null && Number.isNaN(cashReceivedCents) && (
                  <p className="text-xs font-medium text-[#EF4444]">
                    Informe um valor válido (ex: 100,00).
                  </p>
                )}

                {cashChangeCents !== null && cashChangeCents >= 0 && (
                  <div className="flex items-center justify-between rounded-xl border border-[#22C55E]/35 bg-[#22C55E]/10 px-3 py-2">
                    <span className="text-xs font-semibold text-zinc-200">Troco a devolver</span>
                    <span className="text-base font-extrabold text-[#22C55E]">
                      {formatCurrencyBRL(cashChangeCents)}
                    </span>
                  </div>
                )}

                {cashChangeCents !== null && cashChangeCents < 0 && (
                  <div className="flex items-center justify-between rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-3 py-2">
                    <span className="text-xs font-semibold text-amber-200">Valor insuficiente</span>
                    <span className="text-xs font-bold text-[#F59E0B]">
                      Faltam {formatCurrencyBRL(Math.abs(cashChangeCents))}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Resgate de Fidelidade */}
            {checkoutTarget.clientLoyaltyPoints != null && activeRewards.length > 0 && (
              <div className="space-y-2.5 rounded-xl border border-[#f2b632]/30 bg-[#f2b632]/5 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#f2b632]">
                    <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                    Resgate de Fidelidade
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#f2b632]/40 bg-black/60 px-2.5 py-0.5 text-[11px] font-bold text-[#f2b632] tabular-nums">
                    <Award className="h-3 w-3" aria-hidden="true" />
                    Saldo: {checkoutTarget.clientLoyaltyPoints} pts
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {activeRewards.map((reward) => {
                    const balance = checkoutTarget.clientLoyaltyPoints ?? 0;
                    const canRedeem = balance >= reward.pointsCost;
                    const missing = reward.pointsCost - balance;
                    const isSelected = selectedRewardId === reward.id;

                    return (
                      <button
                        key={reward.id}
                        type="button"
                        disabled={!canRedeem}
                        onClick={() => handleToggleReward(reward)}
                        className={`flex flex-col items-start justify-between gap-1 rounded-xl border p-3 text-left transition ${
                          isSelected
                            ? "border-[#f2b632] bg-[#f2b632]/20 shadow-[0_0_14px_rgba(242,182,50,0.2)]"
                            : canRedeem
                              ? "border-white/15 bg-[#111113] hover:border-[#f2b632]/60"
                              : "cursor-not-allowed border-[#242428] bg-[#111113]/50 opacity-55"
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white">
                            {reward.name}
                          </span>
                          <span className="shrink-0 text-[11px] font-bold text-[#f2b632] tabular-nums">
                            {reward.pointsCost} pts
                          </span>
                        </div>
                        <div className="flex w-full items-center justify-between gap-2 text-[11px]">
                          <span className="text-zinc-400 tabular-nums">
                            Desconto até {formatCurrencyBRL(reward.discountCents)}
                          </span>
                          {!canRedeem ? (
                            <span className="font-semibold text-zinc-500 tabular-nums">
                              Faltam {missing} pts
                            </span>
                          ) : isSelected ? (
                            <span className="font-bold text-[#22C55E]">Selecionado</span>
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Desconto / Valor combinado */}
            <div className="space-y-2.5 rounded-xl border border-[#242428] bg-[#18181B] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Desconto / Valor Combinado
                </p>
                {(checkoutDiscountCents > 0 || checkoutDiscountInput || checkoutFinalInput) && (
                  <button
                    type="button"
                    onClick={handleClearDiscount}
                    className="text-[11px] font-semibold text-zinc-400 hover:text-white underline underline-offset-2"
                  >
                    Remover desconto
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">Desconto (R$)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={checkoutDiscountInput}
                    onChange={(e) => handleDiscountInputChange(e.target.value)}
                    placeholder="0,00"
                    className="w-full min-h-[42px] rounded-xl border border-[#242428] bg-[#111113] px-3 text-sm text-white tabular-nums placeholder:text-zinc-600 focus:border-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">Valor combinado (R$)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={checkoutFinalInput}
                    onChange={(e) => handleFinalInputChange(e.target.value)}
                    placeholder={formatCentsToBrlInput(checkoutSubtotalCents)}
                    className="w-full min-h-[42px] rounded-xl border border-[#242428] bg-[#111113] px-3 text-sm text-white tabular-nums placeholder:text-zinc-600 focus:border-white focus:outline-none"
                  />
                </div>
              </div>

              {checkoutDiscountValidationError && (
                <p className="text-xs font-medium text-[#EF4444]">
                  {checkoutDiscountValidationError}
                </p>
              )}

              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">
                  Motivo / Observação (opcional)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={checkoutDiscountNote}
                  onChange={(e) => setCheckoutDiscountNote(e.target.value)}
                  placeholder="Ex: Cliente parceiro, afinidade..."
                  className="w-full min-h-[40px] rounded-xl border border-[#242428] bg-[#111113] px-3 text-xs text-white placeholder:text-zinc-600 focus:border-white focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-[#242428] bg-[#18181B] p-4 tabular-nums">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Subtotal dos serviços</span>
                <span className="font-medium text-zinc-200">
                  {formatCurrencyBRL(checkoutServicesSubtotalCents)}
                </span>
              </div>
              {checkoutProductsSubtotalCents > 0 && (
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>Produtos vendidos</span>
                  <span className="font-medium text-[#f2b632]">
                    {formatCurrencyBRL(checkoutProductsSubtotalCents)}
                  </span>
                </div>
              )}
              {checkoutDiscountCents > 0 && (
                <div className="flex items-center justify-between text-xs text-[#22C55E]">
                  <span>Desconto aplicado</span>
                  <span className="font-semibold">
                    - {formatCurrencyBRL(checkoutDiscountCents)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-[#242428] pt-2">
                <span className="text-sm font-semibold text-zinc-200">Total a Receber</span>
                <span className="text-xl font-extrabold text-[#22C55E]">
                  {formatCurrencyBRL(checkoutTotalCents)}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={
                checkoutSaving ||
                checkoutServiceIds.length === 0 ||
                Boolean(checkoutDiscountValidationError)
              }
              onClick={handleConfirmCheckout}
              className="w-full min-h-[48px] rounded-xl bg-[#22C55E] text-sm font-extrabold text-[#09090B] transition hover:bg-[#16A34A] disabled:opacity-50"
            >
              {checkoutSaving ? "Finalizando..." : "Confirmar Pagamento e Concluir"}
            </button>
          </div>
        </div>
      )}

      {/* MODAL: Reagendar Atendimento */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#242428] bg-[#111113] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">Reagendar Horário</h2>
                <p className="text-xs text-zinc-400">
                  {rescheduleTarget.clientName} · {rescheduleTarget.bookingCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRescheduleTarget(null);
                  setRescheduleConflict(false);
                  setRescheduleError(null);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-[#18181B] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-xl border border-[#242428] bg-[#18181B] p-3 text-xs text-zinc-300">
              Horário atual:{" "}
              <strong className="text-white tabular-nums">
                {formatShopDateBR(rescheduleTarget.startAt)} às{" "}
                {formatShopTimeBR(rescheduleTarget.startAt)}
              </strong>{" "}
              ({formatDurationMin(rescheduleTarget.totalDurationMin)})
            </div>

            {rescheduleError && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200 space-y-2">
                <p>{rescheduleError}</p>
                {rescheduleConflict && (
                  <button
                    type="button"
                    disabled={rescheduleSaving}
                    onClick={(e) => handleRescheduleSubmit(e, true)}
                    className="rounded-lg bg-[#F59E0B] px-3 py-1.5 text-xs font-bold text-[#09090B] hover:bg-amber-400"
                  >
                    Reagendar mesmo assim
                  </button>
                )}
              </div>
            )}

            <form onSubmit={(e) => handleRescheduleSubmit(e, false)} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Nova Data
                  </label>
                  <input
                    type="date"
                    required
                    value={rescheduleDate}
                    onChange={(e) => {
                      setRescheduleDate(e.target.value);
                      setRescheduleConflict(false);
                      setRescheduleError(null);
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-[#f2b632] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Novo Horário
                  </label>
                  <input
                    type="time"
                    required
                    value={rescheduleTime}
                    onChange={(e) => {
                      setRescheduleTime(e.target.value);
                      setRescheduleConflict(false);
                      setRescheduleError(null);
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-[#f2b632] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={rescheduleSaving}
                className="mk-btn-gold w-full min-h-[46px] rounded-full text-xs font-bold uppercase tracking-wider disabled:opacity-50"
              >
                {rescheduleSaving ? "Reagendando..." : "Confirmar Novo Horário"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Cancelamento por Imprevisto */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#242428] bg-[#111113] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Cancelar por Imprevisto</h2>
              <button
                type="button"
                onClick={() => {
                  setCancelTarget(null);
                  setCancelResultWhatsApp(null);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-[#18181B] hover:text-white"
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
                <p className="rounded-xl border border-[#242428] bg-[#18181B] p-3 text-xs text-zinc-300 leading-relaxed">
                  {cancelResultWhatsApp.message}
                </p>
                <a
                  href={cancelResultWhatsApp.url}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 text-sm font-bold text-white transition hover:bg-[#15803D]"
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
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Motivo (obrigatório)
                  </label>
                  <select
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-white focus:outline-none"
                  >
                    {CANCEL_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Observação (opcional)
                  </label>
                  <textarea
                    rows={2}
                    value={cancelNotes}
                    onChange={(e) => setCancelNotes(e.target.value)}
                    placeholder="Ex: Voltamos amanhã normalmente."
                    className="w-full rounded-xl border border-[#242428] bg-[#18181B] p-3 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#242428] bg-[#18181B] p-3 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={keepTimeBlocked}
                    onChange={(e) => setKeepTimeBlocked(e.target.checked)}
                    className="accent-white"
                  />
                  Manter este horário bloqueado na agenda (não liberar para outros clientes)
                </label>

                <button
                  type="submit"
                  disabled={cancelSaving}
                  className="w-full min-h-[46px] rounded-xl bg-[#EF4444] text-sm font-bold text-white transition hover:bg-red-600 disabled:opacity-50"
                >
                  {cancelSaving ? "Cancelando..." : "Confirmar Cancelamento e Gerar WhatsApp"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Venda Avulsa de Produto (Balcão) */}
      {showProductSaleModal && (() => {
        const selectedProd = products.find((p) => p.id === saleProductId) ?? null;
        const maxSaleQty =
          selectedProd && selectedProd.stockQty !== null
            ? Math.min(20, selectedProd.stockQty)
            : 20;
        const liveTotalCents = selectedProd ? selectedProd.priceCents * saleQuantity : 0;

        return (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          >
            <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-[#242428] bg-[#111113] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-white">Venda de Produto (Balcão)</h2>
                  <p className="text-xs text-zinc-400">
                    Registre uma venda avulsa sem vínculo a agendamento.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Fechar modal"
                  onClick={() => setShowProductSaleModal(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-[#18181B] hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {saleError && (
                <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200">
                  {saleError}
                </div>
              )}

              {products.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#242428] bg-[#18181B] p-6 text-center text-xs text-zinc-400">
                  Nenhum produto ativo cadastrado. Cadastre produtos na aba Serviços &gt; Produtos.
                </div>
              ) : (
                <form onSubmit={handleProductSaleSubmit} className="space-y-3.5">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Produto
                    </label>
                    <select
                      required
                      value={saleProductId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setSaleProductId(nextId);
                        const prod = products.find((p) => p.id === nextId);
                        if (prod && prod.stockQty !== null && saleQuantity > prod.stockQty) {
                          setSaleQuantity(Math.max(1, prod.stockQty));
                        }
                      }}
                      className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-[#f2b632] focus:outline-none"
                    >
                      {products.map((p) => (
                        <option
                          key={p.id}
                          value={p.id}
                          disabled={p.stockQty !== null && p.stockQty <= 0}
                        >
                          {p.name} — {formatCurrencyBRL(p.priceCents)}
                          {p.stockQty !== null ? ` (Est: ${p.stockQty})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                        Quantidade
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={Math.max(1, maxSaleQty)}
                        step={1}
                        required
                        value={saleQuantity}
                        onChange={(e) => {
                          const v = Number.parseInt(e.target.value, 10);
                          if (!Number.isNaN(v)) {
                            setSaleQuantity(Math.max(1, Math.min(Math.max(1, maxSaleQty), v)));
                          }
                        }}
                        className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white tabular-nums focus:border-[#f2b632] focus:outline-none"
                      />
                    </div>

                    {isOwner && barbers.length > 0 ? (
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                          Barbeiro
                        </label>
                        <select
                          value={saleBarberId}
                          onChange={(e) => setSaleBarberId(e.target.value)}
                          className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-[#f2b632] focus:outline-none"
                        >
                          {barbers.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}{!b.isActive ? " (Pausado)" : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                          Cliente (opcional)
                        </label>
                        <input
                          type="text"
                          value={saleClientName}
                          onChange={(e) => setSaleClientName(e.target.value)}
                          placeholder="Ex: João"
                          className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#f2b632] focus:outline-none"
                        />
                      </div>
                    )}
                  </div>

                  {isOwner && barbers.length > 0 && (
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                        Nome do Cliente (opcional)
                      </label>
                      <input
                        type="text"
                        value={saleClientName}
                        onChange={(e) => setSaleClientName(e.target.value)}
                        placeholder="Ex: João"
                        className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#f2b632] focus:outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Método de Pagamento
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {PAYMENT_METHODS.map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setSalePayment(method)}
                          className={`min-h-[42px] rounded-xl border px-3 text-xs font-bold transition ${
                            salePayment === method
                              ? "border-[#f2b632] bg-[#f2b632] text-black shadow-[0_0_16px_rgba(242,182,50,0.3)]"
                              : "border-white/15 bg-black/75 text-zinc-200 hover:border-[#f2b632]/60 hover:text-white"
                          }`}
                        >
                          {PAYMENT_METHOD_LABELS[method]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-[#242428] bg-[#18181B] p-4 tabular-nums">
                    <span className="text-sm font-semibold text-zinc-200">Total da Venda</span>
                    <span className="text-xl font-extrabold text-[#22C55E]">
                      {formatCurrencyBRL(liveTotalCents)}
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={
                      saleSaving ||
                      !selectedProd ||
                      (selectedProd.stockQty !== null && selectedProd.stockQty <= 0)
                    }
                    className="mk-btn-gold w-full min-h-[46px] rounded-full text-xs font-bold uppercase tracking-wider disabled:opacity-50"
                  >
                    {saleSaving ? "Registrando..." : "Confirmar Venda"}
                  </button>
                </form>
              )}
            </div>
          </div>
        );
      })()}

      {/* MODAL: Fechar Barbearia por Imprevisto */}
      {isOwner && showEmergencyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#EF4444]/40 bg-[#111113] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Fechar Barbearia por Imprevisto</h2>
              <button
                type="button"
                onClick={() => setShowEmergencyModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-[#18181B] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-zinc-400">
              Isso bloqueia instantaneamente novos agendamentos no site e na API, mantendo os
              agendamentos existentes acessíveis aqui no painel.
            </p>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Motivo exibido aos clientes (opcional)
              </label>
              <input
                type="text"
                value={emergencyInputReason}
                onChange={(e) => setEmergencyInputReason(e.target.value)}
                placeholder="Ex: Falta de energia na quadra. Voltamos amanhã!"
                className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={emergencySaving}
              onClick={() => handleToggleEmergency(true, emergencyInputReason)}
              className="w-full min-h-[46px] rounded-xl bg-[#EF4444] text-sm font-bold text-white transition hover:bg-red-600 disabled:opacity-50"
            >
              {emergencySaving ? "Ativando..." : "Ativar Fechamento de Emergência"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
