import { describe, it, expect } from "vitest";
import { canClientCancelAppointment } from "@/domain/cancellation";
import { parseShopDateTime } from "@/lib/timezone";

describe("Regra de Janela Mínima de Cancelamento (2h)", () => {
  it("permite cancelamento quando faltam exatamente 120 minutos ou mais", () => {
    const startAt = parseShopDateTime("2026-12-21", "15:00");
    const nowExact = parseShopDateTime("2026-12-21", "13:00");
    const nowEarlier = parseShopDateTime("2026-12-21", "11:00");

    expect(canClientCancelAppointment(startAt, "CONFIRMED", 120, nowExact).allowed).toBe(true);
    expect(canClientCancelAppointment(startAt, "CONFIRMED", 120, nowEarlier).allowed).toBe(true);
  });

  it("bloqueia cancelamento quando faltam menos de 120 minutos", () => {
    const startAt = parseShopDateTime("2026-12-21", "15:00");
    const nowLate = parseShopDateTime("2026-12-21", "13:01");

    const result = canClientCancelAppointment(startAt, "CONFIRMED", 120, nowLate);
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("2 horas");
  });

  it("bloqueia cancelamento se o agendamento não estiver CONFIRMED", () => {
    const startAt = parseShopDateTime("2026-12-21", "15:00");
    const now = parseShopDateTime("2026-12-21", "10:00");

    expect(canClientCancelAppointment(startAt, "IN_CHAIR", 120, now).allowed).toBe(false);
    expect(canClientCancelAppointment(startAt, "COMPLETED", 120, now).allowed).toBe(false);
    expect(canClientCancelAppointment(startAt, "CANCELLED_CLIENT", 120, now).allowed).toBe(false);
  });
});
