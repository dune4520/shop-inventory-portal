import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { StockIntakeForm } from "../../inventory/stock-intake/stock-intake-form";

export const dynamic = "force-dynamic";

export default async function MobileScanInventoryPage() {
  const inventorySuggestions = await prisma.inventory.findMany({
    orderBy: [{ updatedAt: "desc" }, { partNumber: "asc" }],
    select: {
      description: true,
      partNumber: true,
      quantityOnHand: true
    },
    take: 100
  });

  return (
    <div className="page-stack">
      <section className="hero">
        <div>
          <p className="eyebrow">Barcode scan to inventory</p>
          <h2>Scan part numbers into inventory — no repair order.</h2>
          <p>
            Use <strong>Take Photo of Barcode</strong>, set quantity and bin, then tap{" "}
            <strong>Add To Inventory</strong>. Repeat with Scan next part for shelf stock and cycle
            counts.
          </p>
        </div>
        <div className="button-row">
          <Link className="button secondary" href="/inventory/stock-intake">
            CSV bulk import
          </Link>
          <Link className="button secondary" href="/mobile/tech-queue">
            Record part on RO
          </Link>
        </div>
      </section>

      <section className="content-grid">
        <article className="mobile-preview">
          <div className="mobile-screen">
            <h3>Scan to inventory</h3>
            <StockIntakeForm
              inventorySuggestions={inventorySuggestions}
              mobileLayout
              quickScanMode
              saveButtonLabel="Add To Inventory"
            />
          </div>
        </article>
      </section>
    </div>
  );
}
