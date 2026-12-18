import { describe, it, expect } from "vitest";
import { normalizeBrPhone, formatBrPhone } from "@/domain/phone";

describe("Normalização de Telefone BR", () => {
  it("normaliza telefone com máscara para DDI 55", () => {
    expect(normalizeBrPhone("(63) 98428-5282")).toBe("5563984285282");
    expect(normalizeBrPhone("63 3214-5678")).toBe("556332145678");
    expect(normalizeBrPhone("+55 (63) 98428-5282")).toBe("5563984285282");
  });

  it("rejeita telefones inválidos", () => {
    expect(normalizeBrPhone("12345")).toBeNull();
    expect(normalizeBrPhone("556398428528299")).toBeNull();
  });

  it("formata telefone normalizado para exibição BR", () => {
    expect(formatBrPhone("5563984285282")).toBe("(63) 98428-5282");
  });
});
