import { RepairOrderStatus, RoPartStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ensureInventoryItemForPartNumber } from "@/services/partEnrichment";

export type ParsedEmsPart = {
  cccListPrice?: string;
  costPrice?: string;
  description?: string | null;
  partNumber: string;
  quantityRequested?: number;
};

export type ParsedEmsRepairOrder = {
  customerName?: string | null;
  parts: ParsedEmsPart[];
  roNumber: string;
  vehicleYearMakeModel?: string | null;
  vin: string;
};

export type EmsImportSummary = {
  fileName: string;
  importedParts: number;
  importedRepairOrders: number;
  matchedInventoryParts: number;
  needsOrderingParts: number;
  pendingAllocationParts: number;
};

type EmsJsonInput = {
  cccListPrice?: unknown;
  costPrice?: unknown;
  customerName?: unknown;
  description?: unknown;
  parts?: unknown;
  partNumber?: unknown;
  quantityRequested?: unknown;
  repairOrders?: unknown;
  roNumber?: unknown;
  vehicleYearMakeModel?: unknown;
  vin?: unknown;
};

const roNumberKeys = ["ronumber", "ro", "repairorder", "repairordernumber", "estimateid"];
const customerKeys = ["customer", "customername", "owner"];
const vinKeys = ["vin", "vehiclenumber"];
const vehicleKeys = ["vehicle", "vehicleyearmakemodel", "yearmakemodel", "yearmakemodeltrim"];
const partNumberKeys = ["partnumber", "part", "oemnumber", "oempartnumber", "partno", "part#"];
const descriptionKeys = ["description", "partdescription", "desc", "partname"];
const quantityKeys = ["quantity", "qty", "quantityrequested"];
const listPriceKeys = ["ccclistprice", "listprice", "price", "estimateprice"];
const costPriceKeys = ["costprice", "cost", "wholesale"];

function clean(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function optional(value: unknown) {
  const cleaned = clean(value);
  return cleaned.length > 0 ? cleaned : null;
}

function normalizeKey(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9#]/g, "");
}

function readMapped(row: Record<string, string>, keys: string[]) {
  for (const key of keys) {
    const value = row[key];

    if (value) {
      return value;
    }
  }

  return "";
}

function parseNumber(value: unknown, defaultValue = 0) {
  const numberValue = Number.parseFloat(String(value ?? "").replace(/[$,]/g, ""));
  return Number.isFinite(numberValue) ? numberValue : defaultValue;
}

function parseInteger(value: unknown, defaultValue = 1) {
  const integerValue = Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(integerValue) ? integerValue : defaultValue;
}

function parseCsvLine(line: string) {
  const values: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    const nextCharacter = line[index + 1];

    if (character === '"' && nextCharacter === '"') {
      current += '"';
      index += 1;
      continue;
    }

    if (character === '"') {
      inQuotes = !inQuotes;
      continue;
    }

    if (character === "," && !inQuotes) {
      values.push(current.trim());
      current = "";
      continue;
    }

    current += character;
  }

  values.push(current.trim());
  return values;
}

function normalizeCsvRows(content: string) {
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2 || !lines[0].includes(",")) {
    return [];
  }

  const headers = parseCsvLine(lines[0]).map(normalizeKey);

  return lines.slice(1).map((line) => {
    const values = parseCsvLine(line);
    return Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""]));
  });
}

function groupRows(rows: Array<Record<string, string>>) {
  const grouped = new Map<string, ParsedEmsRepairOrder>();

  for (const row of rows) {
    const roNumber = readMapped(row, roNumberKeys);
    const vin = readMapped(row, vinKeys);
    const partNumber = readMapped(row, partNumberKeys);

    if (!roNumber || !vin) {
      continue;
    }

    if (!grouped.has(roNumber)) {
      grouped.set(roNumber, {
        customerName: optional(readMapped(row, customerKeys)),
        parts: [],
        roNumber,
        vehicleYearMakeModel: optional(readMapped(row, vehicleKeys)),
        vin
      });
    }

    if (partNumber) {
      grouped.get(roNumber)?.parts.push({
        cccListPrice: String(parseNumber(readMapped(row, listPriceKeys), 0)),
        costPrice: String(parseNumber(readMapped(row, costPriceKeys), 0)),
        description: optional(readMapped(row, descriptionKeys)),
        partNumber,
        quantityRequested: parseInteger(readMapped(row, quantityKeys), 1)
      });
    }
  }

  return [...grouped.values()];
}

function parseJsonInput(content: string) {
  try {
    const parsed = JSON.parse(content) as EmsJsonInput | EmsJsonInput[];
    const repairOrders = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed.repairOrders)
        ? (parsed.repairOrders as EmsJsonInput[])
        : [parsed];

    return repairOrders
      .map<ParsedEmsRepairOrder | null>((order) => {
        const roNumber = clean(order.roNumber);
        const vin = clean(order.vin);

        if (!roNumber || !vin) {
          return null;
        }

        const rawParts = Array.isArray(order.parts) ? (order.parts as EmsJsonInput[]) : [];

        return {
          customerName: optional(order.customerName),
          parts: rawParts
            .map<ParsedEmsPart | null>((part) => {
              const partNumber = clean(part.partNumber);

              if (!partNumber) {
                return null;
              }

              return {
                cccListPrice: String(parseNumber(part.cccListPrice, 0)),
                costPrice: String(parseNumber(part.costPrice, 0)),
                description: optional(part.description),
                partNumber,
                quantityRequested: parseInteger(part.quantityRequested, 1)
              };
            })
            .filter((part): part is ParsedEmsPart => Boolean(part)),
          roNumber,
          vehicleYearMakeModel: optional(order.vehicleYearMakeModel),
          vin
        };
      })
      .filter((order): order is ParsedEmsRepairOrder => Boolean(order));
  } catch {
    return [];
  }
}

function parsePipeInput(content: string) {
  const repairOrders = new Map<string, ParsedEmsRepairOrder>();
  let currentRo: ParsedEmsRepairOrder | null = null;

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();

    if (!line) {
      continue;
    }

    const [recordType, ...fields] = line.split("|").map((field) => field.trim());
    const normalizedType = recordType.toUpperCase();

    if (["RO", "REPAIR_ORDER", "REPAIRORDER"].includes(normalizedType)) {
      const [roNumber, customerName, vin, vehicleYearMakeModel] = fields;

      if (!roNumber || !vin) {
        continue;
      }

      currentRo = {
        customerName: optional(customerName),
        parts: [],
        roNumber,
        vehicleYearMakeModel: optional(vehicleYearMakeModel),
        vin
      };
      repairOrders.set(roNumber, currentRo);
      continue;
    }

    if (["PART", "P"].includes(normalizedType)) {
      const [partNumber, description, quantity, listPrice, costPrice] = fields;

      if (!currentRo || !partNumber) {
        continue;
      }

      currentRo.parts.push({
        cccListPrice: String(parseNumber(listPrice, 0)),
        costPrice: String(parseNumber(costPrice, 0)),
        description: optional(description),
        partNumber,
        quantityRequested: parseInteger(quantity, 1)
      });
    }
  }

  return [...repairOrders.values()];
}

export function parseEmsContent(content: string) {
  const jsonOrders = parseJsonInput(content);

  if (jsonOrders.length > 0) {
    return jsonOrders;
  }

  const csvRows = normalizeCsvRows(content);

  if (csvRows.length > 0) {
    return groupRows(csvRows);
  }

  return parsePipeInput(content);
}

export async function importEmsRepairOrders(fileName: string, content: string) {
  const parsedOrders = parseEmsContent(content);
  const summary: EmsImportSummary = {
    fileName,
    importedParts: 0,
    importedRepairOrders: 0,
    matchedInventoryParts: 0,
    needsOrderingParts: 0,
    pendingAllocationParts: 0
  };

  for (const parsedOrder of parsedOrders) {
    const repairOrder = await prisma.repairOrder.upsert({
      where: { roNumber: parsedOrder.roNumber },
      create: {
        customerName: parsedOrder.customerName,
        roNumber: parsedOrder.roNumber,
        status: RepairOrderStatus.ACTIVE,
        vehicleYearMakeModel: parsedOrder.vehicleYearMakeModel,
        vin: parsedOrder.vin
      },
      update: {
        customerName: parsedOrder.customerName,
        vehicleYearMakeModel: parsedOrder.vehicleYearMakeModel,
        vin: parsedOrder.vin
      }
    });
    summary.importedRepairOrders += 1;

    for (const part of parsedOrder.parts) {
      const inventoryItem = await ensureInventoryItemForPartNumber({
        cccListPrice: part.cccListPrice ?? "0",
        costPrice: part.costPrice ?? "0",
        description: part.description,
        partNumber: part.partNumber
      });
      const hasStock = (inventoryItem?.quantityOnHand ?? 0) > 0;
      const status = hasStock
        ? RoPartStatus.PENDING_STOCK_ALLOCATION
        : RoPartStatus.NEEDS_ORDERING;
      const existingPart = await prisma.roPart.findFirst({
        where: {
          isInEms: true,
          partNumber: part.partNumber,
          roId: repairOrder.id
        }
      });

      if (existingPart) {
        await prisma.roPart.update({
          where: { id: existingPart.id },
          data: {
            cccListPrice: part.cccListPrice ?? "0",
            costPrice: part.costPrice ?? "0",
            description: part.description ?? inventoryItem?.description ?? existingPart.description,
            quantityRequested: part.quantityRequested ?? 1,
            status
          }
        });
      } else {
        await prisma.roPart.create({
          data: {
            addedByUser: "CCC ONE EMS",
            cccListPrice: part.cccListPrice ?? "0",
            costPrice: part.costPrice ?? "0",
            description: part.description ?? inventoryItem?.description ?? null,
            isInEms: true,
            partNumber: part.partNumber,
            quantityRequested: part.quantityRequested ?? 1,
            roId: repairOrder.id,
            status
          }
        });
      }

      summary.importedParts += 1;
      if (hasStock) {
        summary.matchedInventoryParts += 1;
        summary.pendingAllocationParts += 1;
      } else {
        summary.needsOrderingParts += 1;
      }
    }
  }

  return summary;
}

function csvEscape(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv(rows: Array<Record<string, unknown>>) {
  if (rows.length === 0) {
    return "";
  }

  const headers = Object.keys(rows[0]);
  const lines = [
    headers.map(csvEscape).join(","),
    ...rows.map((row) => headers.map((header) => csvEscape(row[header])).join(","))
  ];

  return lines.join("\n");
}
