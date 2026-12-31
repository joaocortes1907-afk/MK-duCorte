import { describe, it, expect } from "vitest";
import { generateBookingCode } from "@/lib/booking-code";
import { getClientIp } from "@/lib/rate-limit";
import {
  barberCreateSchema,
  barberUpdateSchema,
  loginSchema,
  lookupAppointmentsSchema,
} from "@/lib/validators";

describe("Security Hardening", () => {
  describe("generateBookingCode", () => {
    it("matches MK-XXXXXX 6-char alphanumeric format and stays unique across 50 codes", () => {
      const codes = new Set<string>();
      for (let i = 0; i < 50; i++) {
        const code = generateBookingCode();
        expect(code).toMatch(/^MK-[A-Z0-9]{6}$/);
        codes.add(code);
      }
      expect(codes.size).toBe(50);
    });
  });

  describe("lookupAppointmentsSchema", () => {
    const makeItems = (count: number) =>
      Array.from({ length: count }, (_, i) => ({
        phone: "(63) 98428-5282",
        bookingCode: `MK-AB${String(i).padStart(4, "0")}`,
      }));

    it("accepts up to 10 items", () => {
      const result = lookupAppointmentsSchema.safeParse({ items: makeItems(10) });
      expect(result.success).toBe(true);
    });

    it("rejects more than 10 items", () => {
      const result = lookupAppointmentsSchema.safeParse({ items: makeItems(11) });
      expect(result.success).toBe(false);
    });
  });

  describe("barber password policy", () => {
    it("rejects 6-char password and accepts 8-char password in barberCreateSchema", () => {
      const shortResult = barberCreateSchema.safeParse({
        name: "Barbeiro Teste",
        email: "barbeiro@mkducorte.com",
        password: "123456",
      });
      expect(shortResult.success).toBe(false);

      const validResult = barberCreateSchema.safeParse({
        name: "Barbeiro Teste",
        email: "barbeiro@mkducorte.com",
        password: "12345678",
      });
      expect(validResult.success).toBe(true);
    });

    it("rejects 6-char password and accepts 8-char password in barberUpdateSchema", () => {
      expect(barberUpdateSchema.safeParse({ password: "123456" }).success).toBe(false);
      expect(barberUpdateSchema.safeParse({ password: "12345678" }).success).toBe(true);
    });

    it("keeps loginSchema accepting 6+ char passwords for backward compatibility", () => {
      expect(
        loginSchema.safeParse({
          email: "admin@mkducorte.com",
          password: "123456",
        }).success
      ).toBe(true);
    });
  });

  describe("getClientIp", () => {
    it("prioritizes x-vercel-forwarded-for over spoofed x-forwarded-for", () => {
      const req = new Request("https://mkducorte.com/api/appointments", {
        headers: {
          "x-forwarded-for": "1.2.3.4, 5.6.7.8",
          "x-real-ip": "10.0.0.2",
          "x-vercel-forwarded-for": "203.0.113.10, 198.51.100.1",
        },
      });
      expect(getClientIp(req)).toBe("203.0.113.10");
    });

    it("prioritizes x-real-ip over spoofed x-forwarded-for when x-vercel-forwarded-for is absent", () => {
      const req = new Request("https://mkducorte.com/api/appointments", {
        headers: {
          "x-forwarded-for": "1.2.3.4",
          "x-real-ip": "198.51.100.42",
        },
      });
      expect(getClientIp(req)).toBe("198.51.100.42");
    });
  });
});
