export const APPOINTMENT_STATUSES = [
  "CONFIRMED",
  "IN_CHAIR",
  "COMPLETED",
  "CANCELLED_CLIENT",
  "CANCELLED_BARBER",
  "NO_SHOW",
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const ACTIVE_OCCUPYING_STATUSES: ReadonlyArray<AppointmentStatus> = [
  "CONFIRMED",
  "IN_CHAIR",
];

export const PAYMENT_METHODS = [
  "PIX",
  "CREDIT_CARD",
  "DEBIT_CARD",
  "CASH",
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  PIX: "Pix",
  CREDIT_CARD: "Cartão de Crédito",
  DEBIT_CARD: "Cartão de Débito",
  CASH: "Dinheiro",
};

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  CONFIRMED: "Confirmado",
  IN_CHAIR: "Na cadeira",
  COMPLETED: "Concluído",
  CANCELLED_CLIENT: "Cancelado pelo cliente",
  CANCELLED_BARBER: "Cancelado por imprevisto",
  NO_SHOW: "Faltou",
};

export const CANCEL_REASONS = [
  "Imprevisto pessoal",
  "Problema de saúde",
  "Falta de energia/água",
  "Atraso na agenda",
  "Outro",
] as const;

export const EXPENSE_CATEGORIES = [
  "Aluguel",
  "Produtos e Insumos",
  "Energia / Água / Internet",
  "Equipamentos",
  "Marketing",
  "Manutenção",
  "Outros",
] as const;

export const DAY_NAMES_PT: Record<number, string> = {
  0: "Domingo",
  1: "Segunda-feira",
  2: "Terça-feira",
  3: "Quarta-feira",
  4: "Quinta-feira",
  5: "Sexta-feira",
  6: "Sábado",
};

export const DAY_SHORT_PT: Record<number, string> = {
  0: "Dom",
  1: "Seg",
  2: "Ter",
  3: "Qua",
  4: "Qui",
  5: "Sex",
  6: "Sáb",
};
