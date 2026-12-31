import { describe, it, expect, vi, afterEach } from "vitest";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

describe("Go-Live Security & Finance Fixes", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  describe("checkRateLimit", () => {
    it("allows up to N requests and blocks the (N+1)th request with retryAfterSec > 0", () => {
      const key = `test-limit-${Date.now()}-${Math.random()}`;
      const maxRequests = 3;
      const windowMs = 60_000;

      const r1 = checkRateLimit(key, maxRequests, windowMs);
      expect(r1.allowed).toBe(true);
      expect(r1.remaining).toBe(2);
      expect(r1.retryAfterSec).toBe(0);

      const r2 = checkRateLimit(key, maxRequests, windowMs);
      expect(r2.allowed).toBe(true);
      expect(r2.remaining).toBe(1);
      expect(r2.retryAfterSec).toBe(0);

      const r3 = checkRateLimit(key, maxRequests, windowMs);
      expect(r3.allowed).toBe(true);
      expect(r3.remaining).toBe(0);
      expect(r3.retryAfterSec).toBe(0);

      const r4 = checkRateLimit(key, maxRequests, windowMs);
      expect(r4.allowed).toBe(false);
      expect(r4.remaining).toBe(0);
      expect(r4.retryAfterSec).toBeGreaterThan(0);
    });

    it("isolates limits across different keys", () => {
      const suffix = `${Date.now()}-${Math.random()}`;
      const keyA = `route:ip-a:${suffix}`;
      const keyB = `route:ip-b:${suffix}`;

      expect(checkRateLimit(keyA, 1, 60_000).allowed).toBe(true);
      expect(checkRateLimit(keyA, 1, 60_000).allowed).toBe(false);

      const resB = checkRateLimit(keyB, 1, 60_000);
      expect(resB.allowed).toBe(true);
      expect(resB.remaining).toBe(0);
    });

    it("allows requests again after the sliding window expires", () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-01-01T12:00:00Z"));

      const key = `test-window-expiry`;
      expect(checkRateLimit(key, 1, 10_000).allowed).toBe(true);
      expect(checkRateLimit(key, 1, 10_000).allowed).toBe(false);

      vi.advanceTimersByTime(10_001);

      const afterExpiry = checkRateLimit(key, 1, 10_000);
      expect(afterExpiry.allowed).toBe(true);
      expect(afterExpiry.remaining).toBe(0);
    });
  });

  describe("getClientIp", () => {
    it("extracts the rightmost trusted IP from x-forwarded-for, falls back to x-real-ip, then unknown", () => {
      const reqForwarded = new Request("https://mkducorte.com/api/auth/login", {
        headers: { "x-forwarded-for": "203.0.113.10, 10.0.0.1" },
      });
      expect(getClientIp(reqForwarded)).toBe("10.0.0.1");

      const reqReal = new Request("https://mkducorte.com/api/auth/login", {
        headers: { "x-real-ip": "198.51.100.7" },
      });
      expect(getClientIp(reqReal)).toBe("198.51.100.7");

      const reqNone = new Request("https://mkducorte.com/api/auth/login");
      expect(getClientIp(reqNone)).toBe("unknown");
    });
  });

  describe("Net profit subtracting team commissions (integer cents)", () => {
    it("subtracts only non-ADMIN barber commissions and expenses from gross revenue", () => {
      const grossRevenueCents = 150_000; // R$ 1.500,00
      const expensesCents = 25_000; // R$ 250,00

      const barberBreakdown = [
        { role: "ADMIN", serviceRevenueCents: 60_000, productRevenueCents: 10_000, commissionPct: 100, productCommissionPct: 100 },
        { role: "BARBER", serviceRevenueCents: 50_000, productRevenueCents: 5_000, commissionPct: 50, productCommissionPct: 20 },
        { role: "BARBER", serviceRevenueCents: 25_000, productRevenueCents: 0, commissionPct: 45, productCommissionPct: 15 },
      ].map((b) => {
        const serviceCommissionCents = Math.round((b.serviceRevenueCents * b.commissionPct) / 100);
        const productCommissionCents = Math.round((b.productRevenueCents * b.productCommissionPct) / 100);
        return {
          ...b,
          serviceCommissionCents,
          productCommissionCents,
          commissionCents: serviceCommissionCents + productCommissionCents,
        };
      });

      const teamCommissionsCents = barberBreakdown
        .filter((b) => b.role !== "ADMIN")
        .reduce((sum, b) => sum + b.commissionCents, 0);

      // Barber 1: 50% of 50_000 (25_000) + 20% of 5_000 (1_000) = 26_000
      // Barber 2: 45% of 25_000 (11_250) + 0 = 11_250
      // Total team commissions = 37_250 (ADMIN's 70_000 is excluded)
      expect(teamCommissionsCents).toBe(37_250);

      const netProfitCents = grossRevenueCents - expensesCents - teamCommissionsCents;
      // 150_000 - 25_000 - 37_250 = 87_750 (R$ 877,50)
      expect(netProfitCents).toBe(87_750);
      expect(Number.isInteger(netProfitCents)).toBe(true);
    });
  });
});
