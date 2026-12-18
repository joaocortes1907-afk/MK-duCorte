import { describe, it, expect } from "vitest";
import {
  generateAvailableSlots,
  intervalsOverlap,
  hasScheduleConflict,
} from "@/domain/slots";
import { parseShopDateTime } from "@/lib/timezone";

describe("Motor de Slots de 15 minutos e Detecção de Overlap", () => {
  const baseSchedule = {
    isOpen: true,
    openTime: "09:00",
    lunchStart: "12:00",
    lunchEnd: "13:00",
    closeTime: "18:00",
  };

  it("gera grade em passos fixos de 15 min respeitando abertura, almoço e fechamento", () => {
    const dateStr = "2026-12-21"; // Segunda-feira futura
    const now = parseShopDateTime("2026-12-20", "10:00");

    const slots = generateAvailableSlots({
      dateStr,
      durationMin: 15, // Barba = 15 min
      schedule: baseSchedule,
      appointments: [],
      timeBlocks: [],
      now,
    });

    const times = slots.map((s) => s.time);
    expect(times[0]).toBe("09:00");
    expect(times[1]).toBe("09:15");
    expect(times[2]).toBe("09:30");
    // Antes do almoço (12:00) o último de 15 min é 11:45
    expect(times).toContain("11:45");
    expect(times).not.toContain("12:00");
    expect(times).not.toContain("12:45");
    // Retoma às 13:00 e termina em 17:45 (17:45 + 15 = 18:00)
    expect(times).toContain("13:00");
    expect(times[times.length - 1]).toBe("17:45");
  });

  it("impede que serviço de 60 min invada o almoço ou o fechamento", () => {
    const dateStr = "2026-12-21";
    const now = parseShopDateTime("2026-12-20", "10:00");

    const slots = generateAvailableSlots({
      dateStr,
      durationMin: 60, // Corte + Barba = 60 min
      schedule: baseSchedule,
      appointments: [],
      timeBlocks: [],
      now,
    });

    const times = slots.map((s) => s.time);
    expect(times).toContain("11:00"); // 11:00 -> 12:00 (OK)
    expect(times).not.toContain("11:15"); // 11:15 -> 12:15 (invade almoço)
    expect(times).toContain("17:00"); // 17:00 -> 18:00 (OK)
    expect(times).not.toContain("17:15"); // 17:15 -> 18:15 (invade fechamento)
  });

  it("bloqueia slots com conflito de agendamento CONFIRMED/IN_CHAIR e TimeBlock, mas ignora CANCELLED", () => {
    const dateStr = "2026-12-21";
    const now = parseShopDateTime("2026-12-20", "10:00");

    const appointments = [
      {
        startAt: parseShopDateTime(dateStr, "10:00"),
        endAt: parseShopDateTime(dateStr, "10:30"),
        status: "CONFIRMED",
      },
      {
        startAt: parseShopDateTime(dateStr, "14:00"),
        endAt: parseShopDateTime(dateStr, "15:00"),
        status: "IN_CHAIR",
      },
      {
        startAt: parseShopDateTime(dateStr, "16:00"),
        endAt: parseShopDateTime(dateStr, "16:30"),
        status: "CANCELLED_CLIENT",
      },
    ];

    const timeBlocks = [
      {
        startAt: parseShopDateTime(dateStr, "15:00"),
        endAt: parseShopDateTime(dateStr, "15:30"),
      },
    ];

    const slots = generateAvailableSlots({
      dateStr,
      durationMin: 30,
      schedule: baseSchedule,
      appointments,
      timeBlocks,
      now,
    });

    const times = slots.map((s) => s.time);
    // Conflito com 10:00-10:30 bloqueia 09:45, 10:00, 10:15, mas permite 09:30 e 10:30
    expect(times).toContain("09:30");
    expect(times).not.toContain("09:45");
    expect(times).not.toContain("10:00");
    expect(times).not.toContain("10:15");
    expect(times).toContain("10:30");

    // IN_CHAIR 14:00-15:00 + TimeBlock 15:00-15:30 bloqueiam tudo até 15:30
    expect(times).not.toContain("14:00");
    expect(times).not.toContain("15:00");
    expect(times).toContain("15:30");

    // CANCELLED_CLIENT 16:00-16:30 deve ficar livre
    expect(times).toContain("16:00");
  });

  it("aplica antecedência mínima de 30 minutos no dia atual (America/Araguaina)", () => {
    const dateStr = "2026-12-21";
    const now = parseShopDateTime(dateStr, "10:05"); // +30 min = 10:35 -> próximo slot válido é 10:45

    const slots = generateAvailableSlots({
      dateStr,
      durationMin: 30,
      schedule: baseSchedule,
      appointments: [],
      timeBlocks: [],
      now,
    });

    expect(slots[0]?.time).toBe("10:45");
  });

  it("retorna lista vazia quando a barbearia está fechada por imprevisto ou dia fechado", () => {
    const dateStr = "2026-12-21";
    const now = parseShopDateTime("2026-12-20", "10:00");

    expect(
      generateAvailableSlots({
        dateStr,
        durationMin: 30,
        schedule: baseSchedule,
        appointments: [],
        timeBlocks: [],
        now,
        isEmergencyClosed: true,
      })
    ).toEqual([]);

    expect(
      generateAvailableSlots({
        dateStr,
        durationMin: 30,
        schedule: { ...baseSchedule, isOpen: false },
        appointments: [],
        timeBlocks: [],
        now,
      })
    ).toEqual([]);
  });

  it("detecta corretamente overlap exato e permite intervalos adjacentes (double-booking)", () => {
    const a = {
      startAt: parseShopDateTime("2026-12-21", "10:00"),
      endAt: parseShopDateTime("2026-12-21", "10:30"),
    };
    const adjacent = {
      startAt: parseShopDateTime("2026-12-21", "10:30"),
      endAt: parseShopDateTime("2026-12-21", "11:00"),
    };
    const overlapping = {
      startAt: parseShopDateTime("2026-12-21", "10:15"),
      endAt: parseShopDateTime("2026-12-21", "10:45"),
    };

    expect(intervalsOverlap(a, adjacent)).toBe(false);
    expect(intervalsOverlap(a, overlapping)).toBe(true);
    expect(hasScheduleConflict(overlapping, [{ ...a, status: "CONFIRMED" }], [])).toBe(true);
    expect(hasScheduleConflict(adjacent, [{ ...a, status: "CONFIRMED" }], [])).toBe(false);
  });
});
