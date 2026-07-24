import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { BulkInventoryImportForm } from "./bulk-import-form";
import { StockIntakeForm } from "./stock-intake-form";

export const dynamic = "force-dynamic";

export default async function StockIntakePage() {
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
          <p className="eyebrow">Inventory receiving</p>
          <h2>Add stock to inventory without a repair order.</h2>
          <p>
            Scan or type a part number, let the server pull description and product photos from the
            internet (and AI enrichment when enabled), set quantity and bin location, and save
            directly to the inventory catalog. Use CSV import below for large initial loads.
          </p>
        </div>
        <div className="button-row">
          <Link className="button secondary" href="/inventory">
            Back to inventory
          </Link>
          <Link className="button secondary" href="/mobile/scan-inventory">
            Mobile barcode scan
          </Link>
        </div>
      </section>

      <section className="card">
        <h3>Receive stock (single part)</h3>
        <p className="section-copy">
          Photos are downloaded to <code>/images/inventory/</code> on the server when a product image
          is found online.
        </p>
        <StockIntakeForm inventorySuggestions={inventorySuggestions} />
      </section>

      <section className="card">
        <h3>Bulk CSV import</h3>
        <p className="section-copy">
          Import existing shelf stock in bulk. Run Enrich Blanks from the inventory table afterward
          to fill descriptions and photos for rows that were imported with part numbers only.
        </p>
        <BulkInventoryImportForm />
      </section>
    </div>
  );
}
