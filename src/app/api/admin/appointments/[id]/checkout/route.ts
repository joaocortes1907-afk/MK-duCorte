import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { checkoutSchema } from "@/lib/validators";
import { applyCheckoutDiscount, CheckoutDiscountError } from "@/lib/finance";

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

    if (
      existing.status === "CANCELLED_CLIENT" ||
      existing.status === "CANCELLED_BARBER"
    ) {
      return NextResponse.json(
        { error: "Não é possível fechar comanda de um agendamento cancelado." },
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

    const subtotalCents = selectedServices.reduce((acc, s) => acc + s.priceCents, 0);
    const totalDurationMin = selectedServices.reduce((acc, s) => acc + s.durationMin, 0);

    let discountResult;
    try {
      discountResult = applyCheckoutDiscount(subtotalCents, parsed.data.discountCents);
    } catch (err) {
      if (err instanceof CheckoutDiscountError) {
        return NextResponse.json({ error: err.message }, { status: 400 });
      }
      throw err;
    }

    const { discountCents, totalCents } = discountResult;
    const discountNote =
      discountCents > 0 ? (parsed.data.discountNote?.trim() || null) : null;
    const paidAt = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      await tx.appointmentService.deleteMany({ where: { appointmentId: id } });

      const appt = await tx.appointment.update({
        where: { id },
        data: {
          status: "COMPLETED",
          paymentMethod: parsed.data.paymentMethod,
          paidAt,
          totalCents,
          discountCents,
          discountNote,
          totalDurationMin,
          services: {
            create: selectedServices.map((s) => ({
              serviceId: s.id,
              serviceName: s.name,
              priceCents: s.priceCents,
              durationMin: s.durationMin,
            })),
          },
        },
        include: { services: true },
      });

      // Award loyalty points (1 point per R$ 1,00) if not already awarded for this appointment
      const pointsEarned = Math.floor(totalCents / 100);
      if (pointsEarned > 0 && existing.status !== "COMPLETED") {
        const targetClient = existing.clientId
          ? await tx.client.findUnique({ where: { id: existing.clientId } })
          : await tx.client.findUnique({ where: { phone: existing.clientPhone } });

        if (targetClient) {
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
    console.error("POST /api/admin/appointments/[id]/checkout error:", error);
    return NextResponse.json({ error: "Erro ao fechar comanda." }, { status: 500 });
  }
}
