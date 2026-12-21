import { describe, it, expect } from "vitest";
import { applyCheckoutDiscount, CheckoutDiscountError } from "@/lib/finance";
import { checkoutSchema } from "@/lib/validators";

describe("applyCheckoutDiscount", () => {
  it("mantém o total igual ao subtotal quando o desconto é zero", () => {
    const result = applyCheckoutDiscount(7000, 0);
    expect(result).toEqual({
      subtotalCents: 7000,
      discountCents: 0,
      totalCents: 7000,
    });
  });

  it("assume desconto zero quando discountCents não é informado", () => {
    const result = applyCheckoutDiscount(5500);
    expect(result).toEqual({
      subtotalCents: 5500,
      discountCents: 0,
      totalCents: 5500,
    });
  });

  it("aplica desconto parcial corretamente em centavos", () => {
    const result = applyCheckoutDiscount(7000, 2000);
    expect(result).toEqual({
      subtotalCents: 7000,
      discountCents: 2000,
      totalCents: 5000,
    });
  });

  it("permite desconto total (cortesia de R$ 0,00)", () => {
    const result = applyCheckoutDiscount(7000, 7000);
    expect(result).toEqual({
      subtotalCents: 7000,
      discountCents: 7000,
      totalCents: 0,
    });
  });

  it("rejeita desconto negativo", () => {
    expect(() => applyCheckoutDiscount(7000, -100)).toThrow(CheckoutDiscountError);
  });

  it("rejeita desconto maior que o subtotal", () => {
    expect(() => applyCheckoutDiscount(7000, 7001)).toThrow(
      "O desconto não pode ser maior que o subtotal da comanda."
    );
  });

  it("rejeita valores não inteiros ou subtotal negativo", () => {
    expect(() => applyCheckoutDiscount(7000, 10.5)).toThrow(CheckoutDiscountError);
    expect(() => applyCheckoutDiscount(-500, 0)).toThrow(CheckoutDiscountError);
  });
});

describe("checkoutSchema", () => {
  it("valida payload sem discountCents e discountNote usando default 0", () => {
    const parsed = checkoutSchema.safeParse({
      serviceIds: ["svc_1"],
      paymentMethod: "PIX",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.discountCents).toBe(0);
      expect(parsed.data.discountNote).toBeUndefined();
    }
  });

  it("valida payload com discountCents e discountNote válidos", () => {
    const parsed = checkoutSchema.safeParse({
      serviceIds: ["svc_1", "svc_2"],
      paymentMethod: "CASH",
      discountCents: 2000,
      discountNote: "  Cliente parceiro  ",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.discountCents).toBe(2000);
      expect(parsed.data.discountNote).toBe("Cliente parceiro");
    }
  });

  it("aceita discountNote nulo", () => {
    const parsed = checkoutSchema.safeParse({
      serviceIds: ["svc_1"],
      paymentMethod: "CREDIT_CARD",
      discountCents: 500,
      discountNote: null,
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.discountNote).toBeNull();
    }
  });

  it("rejeita discountCents negativo ou decimal", () => {
    const neg = checkoutSchema.safeParse({
      serviceIds: ["svc_1"],
      paymentMethod: "PIX",
      discountCents: -1,
    });
    expect(neg.success).toBe(false);

    const decimal = checkoutSchema.safeParse({
      serviceIds: ["svc_1"],
      paymentMethod: "PIX",
      discountCents: 12.5,
    });
    expect(decimal.success).toBe(false);
  });

  it("rejeita discountNote com mais de 120 caracteres", () => {
    const parsed = checkoutSchema.safeParse({
      serviceIds: ["svc_1"],
      paymentMethod: "DEBIT_CARD",
      discountCents: 1000,
      discountNote: "a".repeat(121),
    });
    expect(parsed.success).toBe(false);
  });
});
