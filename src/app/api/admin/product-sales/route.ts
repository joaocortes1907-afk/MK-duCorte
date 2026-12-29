import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { productSaleCreateSchema } from "@/lib/validators";

class ProductSaleError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "ProductSaleError";
    this.status = status;
  }
}

export async function GET(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const isOwner = session.role === "ADMIN";
    const rawBarberId = request.nextUrl.searchParams.get("barberId")?.trim() || null;
    const filterBarberId = !isOwner
      ? session.barberId
      : rawBarberId && rawBarberId !== "ALL"
        ? rawBarberId
        : null;

    const sales = await prisma.productSale.findMany({
      where: filterBarberId ? { barberId: filterBarberId } : undefined,
      include: {
        barber: { select: { id: true, name: true } },
      },
      orderBy: { soldAt: "desc" },
      take: 50,
    });

    const mapped = sales.map((s) => ({
      ...s,
      barberName: s.barber?.name ?? null,
    }));

    return NextResponse.json({ sales: mapped });
  } catch (error) {
    console.error("GET /api/admin/product-sales error:", error);
    return NextResponse.json({ error: "Erro ao listar vendas de produtos." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = productSaleCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados da venda inválidos." },
        { status: 400 }
      );
    }

    let targetBarberId = session.barberId;
    if (session.role === "ADMIN" && parsed.data.barberId) {
      const targetBarber = await prisma.barber.findFirst({
        where: { id: parsed.data.barberId, isActive: true },
        select: { id: true },
      });
      if (!targetBarber) {
        return NextResponse.json(
          { error: "Barbeiro selecionado não encontrado ou inativo." },
          { status: 400 }
        );
      }
      targetBarberId = targetBarber.id;
    }

    const { productId, quantity, paymentMethod, clientName } = parsed.data;

    const sale = await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({ where: { id: productId } });
      if (!product) {
        throw new ProductSaleError("Produto não encontrado.", 404);
      }
      if (!product.isActive) {
        throw new ProductSaleError("Este produto está inativo.", 400);
      }

      if (product.stockQty !== null) {
        const decremented = await tx.product.updateMany({
          where: { id: product.id, stockQty: { gte: quantity } },
          data: { stockQty: { decrement: quantity } },
        });
        if (decremented.count !== 1) {
          throw new ProductSaleError("Estoque insuficiente para este produto.", 400);
        }
      }

      const created = await tx.productSale.create({
        data: {
          barberId: targetBarberId,
          productId: product.id,
          productName: product.name,
          unitPriceCents: product.priceCents,
          quantity,
          totalCents: product.priceCents * quantity,
          paymentMethod,
          clientName: clientName || null,
        },
        include: {
          barber: { select: { id: true, name: true } },
        },
      });

      return {
        ...created,
        barberName: created.barber?.name ?? null,
      };
    });

    return NextResponse.json({ sale }, { status: 201 });
  } catch (error) {
    if (error instanceof ProductSaleError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("POST /api/admin/product-sales error:", error);
    return NextResponse.json({ error: "Erro ao registrar venda de produto." }, { status: 500 });
  }
}
