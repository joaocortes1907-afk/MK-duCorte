export interface CheckoutDiscountResult {
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
}

export class CheckoutDiscountError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CheckoutDiscountError";
  }
}

/**
 * Pure integer-cent calculation for checkout discounts.
 * Validates that subtotalCents and discountCents are non-negative integers
 * and that discountCents does not exceed subtotalCents.
 */
export function applyCheckoutDiscount(
  subtotalCents: number,
  discountCents: number = 0
): CheckoutDiscountResult {
  if (!Number.isInteger(subtotalCents) || subtotalCents < 0) {
    throw new CheckoutDiscountError(
      "O subtotal da comanda deve ser um valor inteiro não negativo."
    );
  }
  if (!Number.isInteger(discountCents) || discountCents < 0) {
    throw new CheckoutDiscountError(
      "O desconto deve ser um valor inteiro não negativo."
    );
  }
  if (discountCents > subtotalCents) {
    throw new CheckoutDiscountError(
      "O desconto não pode ser maior que o subtotal da comanda."
    );
  }

  return {
    subtotalCents,
    discountCents,
    totalCents: subtotalCents - discountCents,
  };
}
