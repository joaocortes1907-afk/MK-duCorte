import { describe, it, expect } from "vitest";
import {
  adminRescheduleSchema,
  checkoutSchema,
  clientRescheduleSchema,
  customerNoteSchema,
  loyaltyRewardUpdateSchema,
} from "@/lib/validators";
import { APPOINTMENT_STATUSES, STATUS_LABELS } from "@/domain/types";

describe("checkoutSchema com redeemedRewardId", () => {
  it("aceita redeemedRewardId válido", () => {
    const parsed = checkoutSchema.safeParse({
      serviceIds: ["svc_1"],
      paymentMethod: "PIX",
      redeemedRewardId: "reward_100",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.redeemedRewardId).toBe("reward_100");
      expect(parsed.data.discountCents).toBe(0);
    }
  });

  it("aceita redeemedRewardId nulo ou omitido", () => {
    const withNull = checkoutSchema.safeParse({
      serviceIds: ["svc_1"],
      paymentMethod: "CASH",
      redeemedRewardId: null,
    });
    expect(withNull.success).toBe(true);
    if (withNull.success) {
      expect(withNull.data.redeemedRewardId).toBeNull();
    }

    const omitted = checkoutSchema.safeParse({
      serviceIds: ["svc_1"],
      paymentMethod: "DEBIT_CARD",
    });
    expect(omitted.success).toBe(true);
    if (omitted.success) {
      expect(omitted.data.redeemedRewardId).toBeUndefined();
    }
  });

  it("rejeita redeemedRewardId vazio", () => {
    const parsed = checkoutSchema.safeParse({
      serviceIds: ["svc_1"],
      paymentMethod: "PIX",
      redeemedRewardId: "",
    });
    expect(parsed.success).toBe(false);
  });
});

describe("clientRescheduleSchema", () => {
  it("valida reagendamento autenticado sem telefone", () => {
    const parsed = clientRescheduleSchema.safeParse({
      date: "2026-12-28",
      time: "14:30",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.phone).toBeUndefined();
      expect(parsed.data.date).toBe("2026-12-28");
      expect(parsed.data.time).toBe("14:30");
    }
  });

  it("valida e normaliza telefone quando informado", () => {
    const parsed = clientRescheduleSchema.safeParse({
      phone: "(63) 98428-5282",
      date: "2026-12-28",
      time: "09:00",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.phone).toBe("5563984285282");
    }
  });

  it("rejeita data ou horário inválidos", () => {
    expect(
      clientRescheduleSchema.safeParse({ date: "28/12/2026", time: "10:00" }).success
    ).toBe(false);
    expect(
      clientRescheduleSchema.safeParse({ date: "2026-12-28", time: "25:00" }).success
    ).toBe(false);
  });
});

describe("adminRescheduleSchema", () => {
  it("usa allowOverlap=false por padrão", () => {
    const parsed = adminRescheduleSchema.safeParse({
      date: "2026-12-29",
      time: "16:00",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.allowOverlap).toBe(false);
    }
  });

  it("aceita allowOverlap=true explicitamente", () => {
    const parsed = adminRescheduleSchema.safeParse({
      date: "2026-12-29",
      time: "16:00",
      allowOverlap: true,
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.allowOverlap).toBe(true);
    }
  });
});

describe("customerNoteSchema", () => {
  it("aplica trim em notas válidas e aceita string vazia para limpeza", () => {
    const filled = customerNoteSchema.safeParse({ notes: "  Degradê navalhado na zero  " });
    expect(filled.success).toBe(true);
    if (filled.success) {
      expect(filled.data.notes).toBe("Degradê navalhado na zero");
    }

    const empty = customerNoteSchema.safeParse({ notes: "   " });
    expect(empty.success).toBe(true);
    if (empty.success) {
      expect(empty.data.notes).toBe("");
    }
  });

  it("rejeita notas acima de 500 caracteres", () => {
    const parsed = customerNoteSchema.safeParse({ notes: "a".repeat(501) });
    expect(parsed.success).toBe(false);
  });
});

describe("loyaltyRewardUpdateSchema", () => {
  it("aceita atualização parcial válida", () => {
    const parsed = loyaltyRewardUpdateSchema.safeParse({
      name: "  Corte Grátis VIP  ",
      pointsCost: 250,
      discountCents: 4500,
      isActive: false,
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.name).toBe("Corte Grátis VIP");
      expect(parsed.data.pointsCost).toBe(250);
      expect(parsed.data.discountCents).toBe(4500);
      expect(parsed.data.isActive).toBe(false);
    }
  });

  it("rejeita pointsCost abaixo de 10 e discountCents abaixo de 100", () => {
    expect(loyaltyRewardUpdateSchema.safeParse({ pointsCost: 5 }).success).toBe(false);
    expect(loyaltyRewardUpdateSchema.safeParse({ discountCents: 50 }).success).toBe(false);
  });
});

describe("Status NO_SHOW", () => {
  it("está presente em APPOINTMENT_STATUSES e possui rótulo em STATUS_LABELS", () => {
    expect(APPOINTMENT_STATUSES).toContain("NO_SHOW");
    expect(STATUS_LABELS.NO_SHOW).toBe("Faltou");
  });
});
