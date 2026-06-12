import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { StockIntakeForm } from "../../inventory/stock-intake/stock-intake-form";

export const dynamic = "force-dynamic";

export default async function MobileStockIntakePage() {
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
          <p className="eyebrow">Mobile stock intake</p>
          <h2>Scan parts into inventory without attaching a repair order.</h2>
          <p>
            Use this when receiving shelf stock, cycle counts, or initial catalog loads from the shop
            floor.
          </p>
        </div>
      </section>

      <section className="content-grid">
        <article className="mobile-preview">
          <div className="mobile-screen">
            <h3>Receive stock</h3>
            <StockIntakeForm inventorySuggestions={inventorySuggestions} mobileLayout />
            <div className="button-row">
              <Link className="button secondary" href="/inventory/stock-intake">
                Desktop stock intake + CSV
              </Link>
              <Link className="button secondary" href="/mobile/tech-queue">
                Record part on RO
              </Link>
            </div>
          </div>
        </article>
      </section>
    </div>
  );
}
