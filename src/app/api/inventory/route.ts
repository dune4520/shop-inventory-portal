import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const items = await prisma.inventory.findMany({
    take: 50,
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(items);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const item = await prisma.inventory.create({
    data: {
      partNumber: body.partNumber,
      description: body.description ?? null,
      manufacturer: body.manufacturer ?? null,
      quantityOnHand: body.quantityOnHand ?? 0,
      costPrice: body.costPrice,
      cccListPrice: body.cccListPrice,
      imageUrl: body.imageUrl ?? null,
    },
  });
  return NextResponse.json(item, { status: 201 });
}
