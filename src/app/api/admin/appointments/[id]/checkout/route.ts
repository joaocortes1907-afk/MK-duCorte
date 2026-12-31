import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { checkoutSchema } from "@/lib/validators";
import { applyCheckoutDiscount, CheckoutDiscountError } from "@/lib/finance";

class CheckoutRedemptionError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "CheckoutRedemptionError";
    this.status = status;
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = checkoutSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados de fechamento inválidos." },
        { status: 400 }
      );
    }

    const existing = await prisma.appointment.findUnique({
      where: { id },
      include: { services: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Agendamento não encontrado." }, { status: 404 });
    }

    if (session.role !== "ADMIN" && existing.barberId !== session.barberId) {
      return NextResponse.json(
        { error: "Sem permissão para alterar atendimentos de outro barbeiro." },
        { status: 403 }
      );
    }

    if (
      existing.status === "CANCELLED_CLIENT" ||
      existing.status === "CANCELLED_BARBER"
    ) {
      return NextResponse.json(
        { error: "Não é possível fechar comanda de um agendamento cancelado." },
        { status: 409 }
      );
    }

    if (existing.status === "COMPLETED" && session.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Comanda já concluída. Apenas o administrador pode retificar." },
        { status: 409 }
      );
    }

    const redeemedRewardId = parsed.data.redeemedRewardId ?? null;

    if (
      redeemedRewardId &&
      existing.status === "COMPLETED" &&
      existing.redeemedPoints > 0
    ) {
      return NextResponse.json(
        { error: "Um resgate de fidelidade já foi aplicado neste atendimento." },
        { status: 409 }
      );
    }

    const uniqueIds = Array.from(new Set(parsed.data.serviceIds));
    const selectedServices = await prisma.service.findMany({
      where: { id: { in: uniqueIds } },
    });

    if (selectedServices.length !== uniqueIds.length) {
      return NextResponse.json(
        { error: "Um ou mais serviços informados não existem." },
        { status: 400 }
      );
    }

    const productQtyMap = new Map<string, number>();
    for (const item of parsed.data.products) {
      productQtyMap.set(item.productId, (productQtyMap.get(item.productId) ?? 0) + item.quantity);
    }
    const uniqueProductIds = Array.from(productQtyMap.keys());
    const selectedProducts =
      uniqueProductIds.length > 0
        ? await prisma.product.findMany({
            where: { id: { in: uniqueProductIds } },
          })
        : [];

    if (selectedProducts.length !== uniqueProductIds.length) {
      return NextResponse.json(
        { error: "Um ou mais produtos informados não existem." },
        { status: 400 }
      );
    }

    const productItems = selectedProducts.map((product) => ({
      product,
      quantity: productQtyMap.get(product.id) ?? 1,
    }));

    const servicesSubtotalCents = selectedServices.reduce((acc, s) => acc + s.priceCents, 0);
    const productsSubtotalCents = productItems.reduce(
      (acc, item) => acc + item.product.priceCents * item.quantity,
      0
    );
    const subtotalCents = servicesSubtotalCents + productsSubtotalCents;
    const totalDurationMin = selectedServices.reduce((acc, s) => acc + s.durationMin, 0);

    let reward: {
      id: string;
      name: string;
      pointsCost: number;
      discountCents: number;
    } | null = null;

    if (redeemedRewardId) {
      const foundReward = await prisma.loyaltyReward.findFirst({
        where: { id: redeemedRewardId, isActive: true },
        select: { id: true, name: true, pointsCost: true, discountCents: true },
      });

      if (!foundReward) {
        return NextResponse.json(
          { error: "Recompensa de fidelidade não encontrada ou inativa." },
          { status: 400 }
        );
      }

      const clientExists = existing.clientId
        ? await prisma.client.findUnique({
            where: { id: existing.clientId },
            select: { id: true },
          })
        : await prisma.client.findUnique({
            where: { phone: existing.clientPhone },
            select: { id: true },
          });

      if (!clientExists) {
        return NextResponse.json(
          { error: "Este cliente não possui conta de fidelidade cadastrada." },
          { status: 400 }
        );
      }

      reward = foundReward;
    }

    const rewardDiscountCents = reward
      ? Math.min(reward.discountCents, subtotalCents)
      : 0;

    const effectiveDiscountCents = reward
      ? parsed.data.discountCents > 0
        ? parsed.data.discountCents
        : rewardDiscountCents
      : parsed.data.discountCents;

    let discountResult;
    try {
      discountResult = applyCheckoutDiscount(subtotalCents, effectiveDiscountCents);
    } catch (err) {
      if (err instanceof CheckoutDiscountError) {
        return NextResponse.json({ error: err.message }, { status: 400 });
      }
      throw err;
    }

    const { discountCents, totalCents } = discountResult;
    const manualNote = parsed.data.discountNote?.trim() || null;
    const discountNote = reward
      ? (manualNote && !manualNote.toLowerCase().includes(reward.name.toLowerCase())
          ? `Resgate: ${reward.name} — ${manualNote}`
          : `Resgate: ${reward.name}`
        ).slice(0, 120)
      : discountCents > 0
        ? manualNote
        : null;
    const updated = await prisma.$transaction(async (tx) => {
      const freshAppt = await tx.appointment.findUnique({ where: { id } });
      if (!freshAppt) {
        throw new CheckoutRedemptionError("Agendamento não encontrado.", 404);
      }
      const wasCompleted = freshAppt.status === "COMPLETED";
      if (wasCompleted && session.role !== "ADMIN") {
        throw new CheckoutRedemptionError(
          "Comanda já concluída. Apenas o administrador pode retificar.",
          409
        );
      }

      const targetClient = freshAppt.clientId
        ? await tx.client.findUnique({ where: { id: freshAppt.clientId } })
        : await tx.client.findUnique({ where: { phone: freshAppt.clientPhone } });

      if (reward) {
        if (freshAppt.redeemedPoints > 0) {
          throw new CheckoutRedemptionError(
            "Este agendamento já possui um resgate de fidelidade aplicado.",
            409
          );
        }
        if (!targetClient) {
          throw new CheckoutRedemptionError(
            "Este cliente não possui conta de fidelidade cadastrada.",
            400
          );
        }

        const debited = await tx.client.updateMany({
          where: { id: targetClient.id, loyaltyPoints: { gte: reward.pointsCost } },
          data: { loyaltyPoints: { decrement: reward.pointsCost } },
        });

        if (debited.count !== 1) {
          throw new CheckoutRedemptionError(
            "Saldo de pontos insuficiente para este resgate.",
            400
          );
        }

        const claimed = await tx.appointment.updateMany({
          where: { id, redeemedPoints: 0 },
          data: {
            redeemedRewardId: reward.id,
            redeemedPoints: reward.pointsCost,
          },
        });

        if (claimed.count !== 1) {
          throw new CheckoutRedemptionError(
            "Este agendamento já possui um resgate de fidelidade aplicado.",
            409
          );
        }

        await tx.loyaltyTransaction.create({
          data: {
            clientId: targetClient.id,
            appointmentId: freshAppt.id,
            points: -reward.pointsCost,
            description: `Resgate: ${reward.name}`,
          },
        });
      }

      if (!wasCompleted && productItems.length > 0) {
        for (const item of productItems) {
          if (item.product.stockQty !== null) {
            const decremented = await tx.product.updateMany({
              where: { id: item.product.id, stockQty: { gte: item.quantity } },
              data: { stockQty: { decrement: item.quantity } },
            });
            if (decremented.count !== 1) {
              throw new CheckoutRedemptionError(
                `Estoque insuficiente para ${item.product.name}.`,
                400
              );
            }
          }
        }
      }

      await tx.appointmentService.deleteMany({ where: { appointmentId: id } });
      await tx.appointmentProduct.deleteMany({ where: { appointmentId: id } });

      const appt = await tx.appointment.update({
        where: { id },
        data: {
          status: "COMPLETED",
          paymentMethod: parsed.data.paymentMethod,
          paidAt: freshAppt.paidAt ?? new Date(),
          totalCents,
          discountCents,
          discountNote,
          totalDurationMin,
          ...(targetClient && !freshAppt.clientId ? { clientId: targetClient.id } : {}),
          services: {
            create: selectedServices.map((s) => ({
              serviceId: s.id,
              serviceName: s.name,
              priceCents: s.priceCents,
              durationMin: s.durationMin,
            })),
          },
          products: {
            create: productItems.map((item) => ({
              productId: item.product.id,
              productName: item.product.name,
              unitPriceCents: item.product.priceCents,
              quantity: item.quantity,
            })),
          },
        },
        include: { services: true, products: true },
      });

      // Award loyalty points (1 point per R$ 1,00) on remaining paid total if not already awarded
      const pointsEarned = Math.floor(totalCents / 100);
      if (pointsEarned > 0 && !wasCompleted && targetClient) {
        const alreadyAwarded = await tx.loyaltyTransaction.findFirst({
          where: { appointmentId: appt.id, points: { gt: 0 } },
        });
        if (!alreadyAwarded) {
          await tx.client.update({
            where: { id: targetClient.id },
            data: { loyaltyPoints: { increment: pointsEarned } },
          });
          await tx.loyaltyTransaction.create({
            data: {
              clientId: targetClient.id,
              appointmentId: appt.id,
              points: pointsEarned,
              description: `Atendimento ${appt.bookingCode} (${selectedServices.map((s) => s.name).join(" + ")})`,
            },
          });
        }
      }

      return appt;
    });

    return NextResponse.json({ appointment: updated });
  } catch (error) {
    if (error instanceof CheckoutRedemptionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("POST /api/admin/appointments/[id]/checkout error:", error);
    return NextResponse.json({ error: "Erro ao fechar comanda." }, { status: 500 });
  }
}
