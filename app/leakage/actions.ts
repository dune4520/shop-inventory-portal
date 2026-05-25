"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

function readString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function readInteger(formData: FormData, key: string) {
  const value = Number.parseInt(readString(formData, key), 10);
  return Number.isFinite(value) ? value : 0;
}

function readMoney(formData: FormData, key: string) {
  const value = readString(formData, key);
  return value.length > 0 ? value : "0";
}

function readOptionalString(formData: FormData, key: string) {
  const value = readString(formData, key);
  return value.length > 0 ? value : null;
}

export async function recordLeakageRecovery(formData: FormData) {
  const roId = readInteger(formData, "roId");

  if (!roId) {
    throw new Error("Repair order id is required.");
  }

  await prisma.leakageLog.create({
    data: {
      roId,
      leakedAmount: readMoney(formData, "leakedAmount"),
      recoveredAmount: readMoney(formData, "recoveredAmount"),
      notes: readOptionalString(formData, "notes")
    }
  });

  revalidatePath("/");
  revalidatePath("/leakage");
  revalidatePath("/repair-orders");
}
