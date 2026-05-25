import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const inventoryCount = await prisma.inventory.count();
    const roCount = await prisma.repairOrder.count();
    const userCount = await prisma.user.count();

    return NextResponse.json({
      status: "healthy",
      database: "connected",
      counts: {
        inventory: inventoryCount,
        repairOrders: roCount,
        users: userCount,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: "unhealthy",
        database: "disconnected",
        error: error instanceof Error ? error.message : "Unknown error",
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
