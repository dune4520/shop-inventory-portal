import { RoPartStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { ParsedVendorInvoiceLine } from "@/services/receivingOcr";

export async function matchInvoiceLineToRoPart({
  line,
  poNumber,
  roId
}: {
  line: ParsedVendorInvoiceLine;
  poNumber: string | null;
  roId: number | null;
}) {
  const partNumber = line.partNumber.trim().toUpperCase();

  if (roId) {
    const exactOnRo = await prisma.roPart.findFirst({
      where: {
        partNumber: {
          equals: partNumber,
          mode: "insensitive"
        },
        roId,
        status: {
          in: [RoPartStatus.ORDERED, RoPartStatus.NEEDS_ORDERING, RoPartStatus.ARRIVED]
        }
      }
    });

    if (exactOnRo) {
      return { confidence: "ro-selected", roPartId: exactOnRo.id };
    }
  }

  if (poNumber) {
    const poMatch = await prisma.roPart.findFirst({
      include: {
        repairOrder: true
      },
      where: {
        partNumber: {
          equals: partNumber,
          mode: "insensitive"
        },
        purchaseOrderNumber: {
          equals: poNumber,
          mode: "insensitive"
        },
        status: {
          in: [RoPartStatus.ORDERED, RoPartStatus.NEEDS_ORDERING, RoPartStatus.ARRIVED]
        }
      },
      orderBy: {
        updatedAt: "desc"
      }
    });

    if (poMatch) {
      return { confidence: "po-number", roPartId: poMatch.id };
    }
  }

  const openPart = await prisma.roPart.findFirst({
    where: {
      partNumber: {
        equals: partNumber,
        mode: "insensitive"
      },
      status: {
        in: [RoPartStatus.ORDERED, RoPartStatus.NEEDS_ORDERING]
      }
    },
    orderBy: {
      updatedAt: "desc"
    }
  });

  if (openPart) {
    return { confidence: "part-number", roPartId: openPart.id };
  }

  return { confidence: null, roPartId: null };
}

export async function matchParsedInvoiceLines({
  lines,
  poNumber,
  roId
}: {
  lines: ParsedVendorInvoiceLine[];
  poNumber: string | null;
  roId: number | null;
}) {
  const matches = [];

  for (const line of lines) {
    matches.push(
      await matchInvoiceLineToRoPart({
        line,
        poNumber,
        roId
      })
    );
  }

  return matches;
}
