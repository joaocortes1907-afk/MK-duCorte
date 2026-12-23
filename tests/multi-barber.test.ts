import { describe, it, expect } from "vitest";
import {
  barberCreateSchema,
  barberUpdateSchema,
  createPublicAppointmentSchema,
} from "@/lib/validators";

describe("Multi-Barber validators & commission math", () => {
  describe("barberCreateSchema", () => {
    it("accepts valid barber payload with defaults", () => {
      const result = barberCreateSchema.safeParse({
        name: "Barbeiro 2",
        email: "BARBEIRO2@MKDUCorte.com ",
        password: "secret123",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.name).toBe("Barbeiro 2");
        expect(result.data.email).toBe("barbeiro2@mkducorte.com");
        expect(result.data.role).toBe("BARBER");
        expect(result.data.commissionPct).toBe(50);
        expect(result.data.isActive).toBe(true);
      }
    });

    it("accepts explicit ADMIN role and custom commissionPct", () => {
      const result = barberCreateSchema.safeParse({
        name: "Mikael",
        email: "mikael@mkducorte.com",
        password: "password123",
        role: "ADMIN",
        commissionPct: 100,
        isActive: true,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.role).toBe("ADMIN");
        expect(result.data.commissionPct).toBe(100);
      }
    });

    it("rejects invalid email, short password, invalid role, or out-of-range commissionPct", () => {
      expect(
        barberCreateSchema.safeParse({
          name: "A",
          email: "not-an-email",
          password: "123",
          role: "OWNER",
          commissionPct: 150,
        }).success
      ).toBe(false);

      expect(
        barberCreateSchema.safeParse({
          name: "João",
          email: "joao@mkducorte.com",
          password: "password123",
          commissionPct: -5,
        }).success
      ).toBe(false);
    });
  });

  describe("barberUpdateSchema", () => {
    it("accepts partial updates including commissionPct, role, isActive, sortOrder", () => {
      const result = barberUpdateSchema.safeParse({
        commissionPct: 60,
        isActive: false,
        sortOrder: 3,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.commissionPct).toBe(60);
        expect(result.data.isActive).toBe(false);
        expect(result.data.sortOrder).toBe(3);
      }
    });

    it("rejects short password or invalid commissionPct on update", () => {
      expect(barberUpdateSchema.safeParse({ password: "123" }).success).toBe(false);
      expect(barberUpdateSchema.safeParse({ commissionPct: 101 }).success).toBe(false);
      expect(barberUpdateSchema.safeParse({ commissionPct: 45.5 }).success).toBe(false);
    });
  });

  describe("createPublicAppointmentSchema with/without barberId", () => {
    const basePayload = {
      serviceIds: ["svc_corte"],
      date: "2026-12-28",
      time: "10:00",
      clientName: "Carlos Silva",
      clientPhone: "(63) 98428-5282",
    };

    it("accepts payload without barberId", () => {
      const result = createPublicAppointmentSchema.safeParse(basePayload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.barberId).toBeUndefined();
      }
    });

    it("accepts payload with barberId = ANY or specific ID or null", () => {
      const anyResult = createPublicAppointmentSchema.safeParse({
        ...basePayload,
        barberId: "ANY",
      });
      expect(anyResult.success).toBe(true);

      const specificResult = createPublicAppointmentSchema.safeParse({
        ...basePayload,
        barberId: "barber_2",
      });
      expect(specificResult.success).toBe(true);
      if (specificResult.success) {
        expect(specificResult.data.barberId).toBe("barber_2");
      }

      const nullResult = createPublicAppointmentSchema.safeParse({
        ...basePayload,
        barberId: null,
      });
      expect(nullResult.success).toBe(true);
    });

    it("rejects empty string barberId", () => {
      const result = createPublicAppointmentSchema.safeParse({
        ...basePayload,
        barberId: "",
      });
      expect(result.success).toBe(false);
    });
  });

  describe("integer-cent commission math", () => {
    const calcCommissionCents = (revenueCents: number, commissionPct: number) =>
      Math.round((revenueCents * commissionPct) / 100);

    it("computes exact integer cents without floating-point drift", () => {
      expect(calcCommissionCents(4500, 50)).toBe(2250);
      expect(calcCommissionCents(3500, 40)).toBe(1400);
      expect(calcCommissionCents(10000, 100)).toBe(10000);
      expect(calcCommissionCents(10000, 0)).toBe(0);
    });

    it("rounds half-cents cleanly to nearest integer cent", () => {
      expect(calcCommissionCents(3333, 50)).toBe(1667);
      expect(calcCommissionCents(4999, 33)).toBe(1650);
    });
  });
});
