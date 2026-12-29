import { describe, it, expect } from "vitest";
import {
  productUpsertSchema,
  productSaleCreateSchema,
  barberReviewCreateSchema,
  checkoutSchema,
} from "@/lib/validators";

describe("Products, Counter Sales, Reviews & Product Commission", () => {
  describe("productUpsertSchema", () => {
    it("accepts valid product with stockQty and description", () => {
      const result = productUpsertSchema.safeParse({
        name: "Pomada Modeladora Matte",
        description: "Fixação forte sem brilho",
        priceCents: 4500,
        stockQty: 12,
        isActive: true,
        sortOrder: 1,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.name).toBe("Pomada Modeladora Matte");
        expect(result.data.priceCents).toBe(4500);
        expect(result.data.stockQty).toBe(12);
      }
    });

    it("accepts unlimited stock (null) and zero stock", () => {
      const unlimited = productUpsertSchema.safeParse({
        name: "Óleo para Barba",
        priceCents: 3500,
        stockQty: null,
      });
      expect(unlimited.success).toBe(true);

      const zeroStock = productUpsertSchema.safeParse({
        name: "Balm Hidratante",
        priceCents: 3000,
        stockQty: 0,
      });
      expect(zeroStock.success).toBe(true);
    });

    it("rejects short name, low price, negative stock, or float stock", () => {
      expect(
        productUpsertSchema.safeParse({ name: "A", priceCents: 2000 }).success
      ).toBe(false);
      expect(
        productUpsertSchema.safeParse({ name: "Pomada", priceCents: 50 }).success
      ).toBe(false);
      expect(
        productUpsertSchema.safeParse({
          name: "Pomada",
          priceCents: 3000,
          stockQty: -1,
        }).success
      ).toBe(false);
      expect(
        productUpsertSchema.safeParse({
          name: "Pomada",
          priceCents: 3000,
          stockQty: 2.5,
        }).success
      ).toBe(false);
    });
  });

  describe("productSaleCreateSchema", () => {
    it("accepts valid standalone sale with default quantity 1", () => {
      const result = productSaleCreateSchema.safeParse({
        productId: "prod_pomada",
        paymentMethod: "PIX",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.quantity).toBe(1);
        expect(result.data.paymentMethod).toBe("PIX");
      }
    });

    it("accepts explicit quantity, barberId, and clientName", () => {
      const result = productSaleCreateSchema.safeParse({
        productId: "prod_oleo",
        quantity: 3,
        paymentMethod: "CREDIT_CARD",
        barberId: "barber_2",
        clientName: "João Pedro",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.quantity).toBe(3);
        expect(result.data.barberId).toBe("barber_2");
        expect(result.data.clientName).toBe("João Pedro");
      }
    });

    it("rejects invalid quantity or paymentMethod", () => {
      expect(
        productSaleCreateSchema.safeParse({
          productId: "prod_1",
          quantity: 0,
          paymentMethod: "PIX",
        }).success
      ).toBe(false);
      expect(
        productSaleCreateSchema.safeParse({
          productId: "prod_1",
          quantity: 51,
          paymentMethod: "PIX",
        }).success
      ).toBe(false);
      expect(
        productSaleCreateSchema.safeParse({
          productId: "prod_1",
          quantity: 1,
          paymentMethod: "BITCOIN",
        }).success
      ).toBe(false);
    });
  });

  describe("barberReviewCreateSchema", () => {
    it("accepts integer ratings from 1 to 5 with optional comment and phone", () => {
      for (const rating of [1, 2, 3, 4, 5]) {
        const result = barberReviewCreateSchema.safeParse({
          rating,
          comment: "Excelente atendimento!",
          phone: "(63) 98428-5282",
        });
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.rating).toBe(rating);
          expect(result.data.phone).toBe("5563984285282");
        }
      }
    });

    it("accepts review without phone or comment", () => {
      const result = barberReviewCreateSchema.safeParse({ rating: 5 });
      expect(result.success).toBe(true);
    });

    it("rejects ratings 0, 6, negative, or float values", () => {
      expect(barberReviewCreateSchema.safeParse({ rating: 0 }).success).toBe(false);
      expect(barberReviewCreateSchema.safeParse({ rating: 6 }).success).toBe(false);
      expect(barberReviewCreateSchema.safeParse({ rating: -1 }).success).toBe(false);
      expect(barberReviewCreateSchema.safeParse({ rating: 4.5 }).success).toBe(false);
    });

    it("rejects comment longer than 300 characters", () => {
      const result = barberReviewCreateSchema.safeParse({
        rating: 5,
        comment: "a".repeat(301),
      });
      expect(result.success).toBe(false);
    });
  });

  describe("checkoutSchema with products", () => {
    it("defaults products to empty array when omitted", () => {
      const result = checkoutSchema.safeParse({
        serviceIds: ["svc_corte"],
        paymentMethod: "PIX",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.products).toEqual([]);
      }
    });

    it("accepts valid products array alongside services", () => {
      const result = checkoutSchema.safeParse({
        serviceIds: ["svc_corte", "svc_barba"],
        products: [
          { productId: "prod_pomada", quantity: 2 },
          { productId: "prod_oleo", quantity: 1 },
        ],
        paymentMethod: "DEBIT_CARD",
        discountCents: 500,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.products).toHaveLength(2);
        expect(result.data.products[0]).toEqual({ productId: "prod_pomada", quantity: 2 });
      }
    });

    it("rejects invalid product items in checkout", () => {
      expect(
        checkoutSchema.safeParse({
          serviceIds: ["svc_corte"],
          products: [{ productId: "", quantity: 1 }],
          paymentMethod: "CASH",
        }).success
      ).toBe(false);

      expect(
        checkoutSchema.safeParse({
          serviceIds: ["svc_corte"],
          products: [{ productId: "prod_1", quantity: 0 }],
          paymentMethod: "CASH",
        }).success
      ).toBe(false);

      expect(
        checkoutSchema.safeParse({
          serviceIds: ["svc_corte"],
          products: [{ productId: "prod_1", quantity: 1.5 }],
          paymentMethod: "CASH",
        }).success
      ).toBe(false);
    });
  });

  describe("50% product commission calculation in integer cents", () => {
    const calcCommission = (revenueCents: number, pct: number) =>
      Math.round((revenueCents * pct) / 100);

    const splitAppointmentRevenue = (
      totalCents: number,
      products: ReadonlyArray<{ unitPriceCents: number; quantity: number }>
    ) => {
      const apptProductsGross = products.reduce(
        (acc, p) => acc + p.unitPriceCents * p.quantity,
        0
      );
      const apptProductsNet = Math.min(totalCents, apptProductsGross);
      const apptServicesNet = totalCents - apptProductsNet;
      return { apptServicesNet, apptProductsNet };
    };

    it("computes 50% product commission in integer cents without float drift", () => {
      // R$ 45,00 pomada * 2 = R$ 90,00 -> 50% = R$ 45,00 (4500 cents)
      expect(calcCommission(9000, 50)).toBe(4500);
      // Odd cent value: R$ 39,99 -> 50% = 2000 cents (rounded cleanly)
      expect(calcCommission(3999, 50)).toBe(2000);
      // Owner 100% product commission
      expect(calcCommission(4500, 100)).toBe(4500);
    });

    it("splits appointment services & products cleanly and sums commissions with standalone sales", () => {
      // Appointment: Corte (4000) + Pomada (4500) - Desconto (500) = 8000
      const split = splitAppointmentRevenue(8000, [{ unitPriceCents: 4500, quantity: 1 }]);
      expect(split.apptProductsNet).toBe(4500);
      expect(split.apptServicesNet).toBe(3500);
      expect(split.apptServicesNet + split.apptProductsNet).toBe(8000);

      // Plus standalone counter sale of Óleo (3500)
      const totalServiceRev = split.apptServicesNet; // 3500
      const totalProductRev = split.apptProductsNet + 3500; // 8000

      // Barber: 40% on services, 50% on products
      const serviceCommissionCents = calcCommission(totalServiceRev, 40); // 1400
      const productCommissionCents = calcCommission(totalProductRev, 50); // 4000
      expect(serviceCommissionCents).toBe(1400);
      expect(productCommissionCents).toBe(4000);
      expect(serviceCommissionCents + productCommissionCents).toBe(5400);
    });

    it("caps product revenue cleanly if discount exceeds services subtotal", () => {
      // Corte (3000) + Pomada (4500) = 7500, huge discount 4000 -> totalCents = 3500
      const split = splitAppointmentRevenue(3500, [{ unitPriceCents: 4500, quantity: 1 }]);
      expect(split.apptProductsNet).toBe(3500);
      expect(split.apptServicesNet).toBe(0);
      expect(split.apptServicesNet + split.apptProductsNet).toBe(3500);
    });
  });
});
