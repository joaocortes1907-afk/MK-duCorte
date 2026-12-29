import { z } from "zod";
import { normalizeBrPhone } from "@/domain/phone";
import { PAYMENT_METHODS, CANCEL_REASONS } from "@/domain/types";

export const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
export const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const brPhoneSchema = z
  .string()
  .min(10, "Informe um WhatsApp válido com DDD")
  .transform((val, ctx) => {
    const normalized = normalizeBrPhone(val);
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Informe um telefone brasileiro válido (10 ou 11 dígitos com DDD).",
      });
      return z.NEVER;
    }
    return normalized;
  });

export const createPublicAppointmentSchema = z.object({
  serviceIds: z.array(z.string().min(1)).min(1, "Selecione pelo menos um serviço."),
  barberId: z.string().min(1).optional().nullable(),
  date: z.string().regex(dateRegex, "Data inválida (use YYYY-MM-DD)."),
  time: z.string().regex(timeRegex, "Horário inválido (use HH:mm)."),
  clientName: z.string().trim().min(2, "Informe seu nome completo.").max(80),
  clientPhone: brPhoneSchema,
});

export const lookupAppointmentsSchema = z.union([
  z.object({
    phone: brPhoneSchema,
    bookingCode: z.string().trim().min(4, "Informe o código do agendamento.").max(16),
  }),
  z.object({
    items: z
      .array(
        z.object({
          phone: brPhoneSchema,
          bookingCode: z.string().trim().min(4).max(16),
        })
      )
      .min(1)
      .max(30),
  }),
]);

export const clientCancelSchema = z.object({
  phone: brPhoneSchema,
});

export const loginSchema = z.object({
  email: z.string().trim().email("E-mail inválido."),
  password: z.string().min(6, "Senha inválida."),
});

export const walkInAppointmentSchema = z.object({
  serviceIds: z.array(z.string().min(1)).min(1, "Selecione pelo menos um serviço."),
  barberId: z.string().min(1).optional().nullable(),
  date: z.string().regex(dateRegex, "Data inválida."),
  time: z.string().regex(timeRegex, "Horário inválido."),
  clientName: z.string().trim().min(2, "Informe o nome do cliente.").max(80),
  clientPhone: brPhoneSchema,
  allowOverlap: z.boolean().optional().default(false),
});

export const checkoutSchema = z.object({
  serviceIds: z.array(z.string().min(1)).min(1, "Mantenha pelo menos um serviço na comanda."),
  products: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .optional()
    .default([]),
  paymentMethod: z.enum(PAYMENT_METHODS, {
    errorMap: () => ({ message: "Selecione o método de pagamento." }),
  }),
  discountCents: z.number().int().min(0, "O desconto não pode ser negativo.").optional().default(0),
  discountNote: z.string().trim().max(120, "A observação pode ter no máximo 120 caracteres.").optional().nullable(),
  redeemedRewardId: z.string().min(1).optional().nullable(),
});

export const barberCancelSchema = z.object({
  reason: z.enum(CANCEL_REASONS, {
    errorMap: () => ({ message: "Selecione o motivo do cancelamento." }),
  }),
  notes: z.string().trim().max(300).optional().nullable(),
  keepTimeBlocked: z.boolean().default(false),
});

export const createTimeBlockSchema = z.object({
  barberId: z.string().min(1).optional().nullable(),
  date: z.string().regex(dateRegex, "Data inválida."),
  startTime: z.string().regex(timeRegex, "Horário inicial inválido."),
  endTime: z.string().regex(timeRegex, "Horário final inválido."),
  reason: z.string().trim().min(2, "Informe o motivo do bloqueio.").max(120),
});

export const serviceUpsertSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do serviço.").max(80),
  priceCents: z.number().int().min(100, "Valor mínimo R$ 1,00."),
  durationMin: z.number().int().min(15, "Duração mínima de 15 min.").max(240),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export const expenseUpsertSchema = z.object({
  description: z.string().trim().min(2, "Informe a descrição da despesa.").max(120),
  category: z.string().trim().min(2, "Informe a categoria.").max(60),
  amountCents: z.number().int().min(1, "Valor deve ser maior que zero."),
  date: z.string().regex(dateRegex, "Data inválida."),
});

export const updateSettingsSchema = z.object({
  minCancelNoticeMin: z.number().int().min(0).max(1440).optional(),
  isEmergencyClosed: z.boolean().optional(),
  emergencyReason: z.string().trim().max(200).optional().nullable(),
  businessHours: z
    .array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        isOpen: z.boolean(),
        openTime: z.string().regex(timeRegex),
        lunchStart: z.string().regex(timeRegex).nullable().optional(),
        lunchEnd: z.string().regex(timeRegex).nullable().optional(),
        closeTime: z.string().regex(timeRegex),
      })
    )
    .optional(),
});

export const clientRescheduleSchema = z.object({
  phone: brPhoneSchema.optional(),
  date: z.string().regex(dateRegex, "Data inválida (use YYYY-MM-DD)."),
  time: z.string().regex(timeRegex, "Horário inválido (use HH:mm)."),
});

export const adminRescheduleSchema = z.object({
  date: z.string().regex(dateRegex, "Data inválida (use YYYY-MM-DD)."),
  time: z.string().regex(timeRegex, "Horário inválido (use HH:mm)."),
  allowOverlap: z.boolean().optional().default(false),
});

export const customerNoteSchema = z.object({
  notes: z.string().trim().max(500, "A ficha técnica pode ter no máximo 500 caracteres."),
});

export const loyaltyRewardUpdateSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da recompensa.").max(80).optional(),
  description: z.string().trim().max(200).optional().nullable(),
  pointsCost: z.number().int().min(10, "Mínimo de 10 pontos.").max(100000).optional(),
  discountCents: z.number().int().min(100, "Valor mínimo R$ 1,00.").optional(),
  isActive: z.boolean().optional(),
});

export const barberCreateSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do barbeiro.").max(80),
  email: z.string().trim().toLowerCase().email("E-mail inválido."),
  password: z.string().min(6, "A senha deve ter pelo menos 6 caracteres.").max(100),
  role: z.enum(["ADMIN", "BARBER"]).optional().default("BARBER"),
  commissionPct: z.number().int().min(0).max(100).optional().default(50),
  productCommissionPct: z.number().int().min(0).max(100).optional().default(50),
  isActive: z.boolean().optional().default(true),
});

export const barberUpdateSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do barbeiro.").max(80).optional(),
  email: z.string().trim().toLowerCase().email("E-mail inválido.").optional(),
  password: z.string().min(6, "A senha deve ter pelo menos 6 caracteres.").max(100).optional(),
  role: z.enum(["ADMIN", "BARBER"]).optional(),
  commissionPct: z.number().int().min(0).max(100).optional(),
  productCommissionPct: z.number().int().min(0).max(100).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(99).optional(),
});

export const productUpsertSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do produto.").max(80),
  description: z.string().trim().max(200).optional().nullable(),
  priceCents: z.number().int().min(100, "Valor mínimo R$ 1,00."),
  stockQty: z.number().int().min(0, "Estoque não pode ser negativo.").max(9999).optional().nullable(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export const productSaleCreateSchema = z.object({
  productId: z.string().min(1, "Selecione um produto."),
  quantity: z.number().int().min(1, "Quantidade mínima 1.").max(50).default(1),
  paymentMethod: z.enum(PAYMENT_METHODS, {
    errorMap: () => ({ message: "Selecione o método de pagamento." }),
  }),
  barberId: z.string().min(1).optional().nullable(),
  clientName: z.string().trim().max(80).optional().nullable(),
});

export const barberReviewCreateSchema = z.object({
  phone: brPhoneSchema.optional(),
  rating: z.number().int().min(1, "Nota mínima é 1 estrela.").max(5, "Nota máxima é 5 estrelas."),
  comment: z.string().trim().max(300, "Comentário pode ter no máximo 300 caracteres.").optional().nullable(),
});
