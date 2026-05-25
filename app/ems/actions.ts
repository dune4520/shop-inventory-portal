"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { importEmsRepairOrders } from "@/services/emsIntegration";

export async function importEmsFile(formData: FormData) {
  const file = formData.get("emsFile");

  if (!(file instanceof File) || file.size === 0) {
    redirect("/ems?error=missing-file");
  }

  const content = await file.text();
  const summary = await importEmsRepairOrders(file.name, content);
  const params = new URLSearchParams({
    fileName: summary.fileName,
    importedParts: String(summary.importedParts),
    importedRepairOrders: String(summary.importedRepairOrders),
    matchedInventoryParts: String(summary.matchedInventoryParts),
    needsOrderingParts: String(summary.needsOrderingParts),
    pendingAllocationParts: String(summary.pendingAllocationParts),
    success: "1"
  });

  revalidatePath("/ems");
  revalidatePath("/inventory");
  revalidatePath("/repair-orders");
  revalidatePath("/leakage");
  redirect(`/ems?${params.toString()}`);
}
