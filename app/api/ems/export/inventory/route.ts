import { Inventory } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { toCsv } from "@/services/emsIntegration";

export async function GET() {
  const inventory = await prisma.inventory.findMany({
    orderBy: [{ partNumber: "asc" }]
  });
  const rows = inventory.map((item: Inventory) => ({
    binLocation: item.binLocation,
    category: item.category,
    cccListPrice: Number(item.cccListPrice).toFixed(2),
    costPrice: item.costPrice.toFixed(2),
    description: item.description,
    imageUrl: item.imageUrl,
    manufacturer: item.manufacturer,
    partNumber: item.partNumber,
    quantityOnHand: item.quantityOnHand,
    reorderPoint: item.reorderPoint,
    vinPrefix: item.vinPrefix
  }));

  return new Response(toCsv(rows), {
    headers: {
      "Content-Disposition": `attachment; filename="inventory-export-${Date.now()}.csv"`,
      "Content-Type": "text/csv; charset=utf-8"
    }
  });
}
