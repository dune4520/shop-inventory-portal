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
            Scan part barcodes into inventory without a repair order. The scanner retries difficult
            photos (contrast, zoom, tilt, OCR). When <code>OPENAI_API_KEY</code> is configured on
            the server, AI enrichment fills cleaner descriptions from internet search results.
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
