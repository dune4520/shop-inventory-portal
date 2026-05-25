import { prisma } from "@/lib/prisma";
import { toCsv } from "@/services/emsIntegration";

export async function GET() {
  const repairOrders = await prisma.repairOrder.findMany({
    include: {
      parts: {
        orderBy: [{ createdAt: "asc" }]
      }
    },
    orderBy: [{ updatedAt: "desc" }, { roNumber: "asc" }]
  });
  const rows: Array<Record<string, unknown>> = [];

  for (const order of repairOrders) {
    if (order.parts.length > 0) {
      for (const part of order.parts) {
        rows.push({
          addedByUser: part.addedByUser,
          cccListPrice: part.cccListPrice.toFixed(2),
          costPrice: part.costPrice.toFixed(2),
          customerName: order.customerName,
          description: part.description,
          isInEms: part.isInEms,
          isPhysicallyUsed: part.isPhysicallyUsed,
          partNumber: part.partNumber,
          quantityAllocated: part.quantityAllocated,
          quantityRequested: part.quantityRequested,
          roNumber: order.roNumber,
          roStatus: order.status,
          status: part.status,
          vehicleYearMakeModel: order.vehicleYearMakeModel,
          vin: order.vin
        });
      }
    } else {
      rows.push({
        addedByUser: "",
        cccListPrice: "",
        costPrice: "",
        customerName: order.customerName,
        description: "",
        isInEms: "",
        isPhysicallyUsed: "",
        partNumber: "",
        quantityAllocated: "",
        quantityRequested: "",
        roNumber: order.roNumber,
        roStatus: order.status,
        status: "",
        vehicleYearMakeModel: order.vehicleYearMakeModel,
        vin: order.vin
      });
    }
  }

  return new Response(toCsv(rows), {
    headers: {
      "Content-Disposition": `attachment; filename="repair-orders-export-${Date.now()}.csv"`,
      "Content-Type": "text/csv; charset=utf-8"
    }
  });
}
