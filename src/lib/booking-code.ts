import { randomInt } from "node:crypto";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * Generates a readable booking code like "MK-4F9A2K".
 */
export function generateBookingCode(): string {
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += ALPHABET[randomInt(0, ALPHABET.length)];
  }
  return `MK-${code}`;
}
