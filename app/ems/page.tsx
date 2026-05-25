import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { importEmsFile } from "./actions";

export const dynamic = "force-dynamic";

type EmsSearchParams = Promise<{
  error?: string;
  fileName?: string;
  importedParts?: string;
  importedRepairOrders?: string;
  matchedInventoryParts?: string;
  needsOrderingParts?: string;
  pendingAllocationParts?: string;
  success?: string;
}>;

function readNumber(value: string | undefined) {
  const numberValue = Number.parseInt(value ?? "0", 10);
  return Number.isFinite(numberValue) ? numberValue : 0;
}

export default async function EmsPortalPage({
  searchParams
}: {
  searchParams: EmsSearchParams;
}) {
  const params = await searchParams;
  const [repairOrderCount, roPartCount, inventoryCount] = await Promise.all([
    prisma.repairOrder.count(),
    prisma.roPart.count(),
    prisma.inventory.count()
  ]);
  const importSucceeded = params.success === "1";

  return (
    <div className="page-stack">
      <section className="hero">
        <div>
          <p className="eyebrow">CCC ONE EMS portal</p>
          <h2>Import estimate parts and export shop inventory data.</h2>
          <p>
            Upload CCC ONE EMS-style exports to create or update repair orders and RO parts. The
            importer cross-references inventory, enriches new part numbers, and routes parts into
            pending allocation or needs-ordering queues.
          </p>
        </div>
        <div className="button-row">
          <Link className="button secondary" href="/repair-orders">
            Review Repair Orders
          </Link>
          <Link className="button secondary" href="/inventory">
            Review Inventory
          </Link>
        </div>
      </section>

      <section className="metric-grid" aria-label="EMS portal metrics">
        <article className="card">
          <p className="metric-label">Repair Orders</p>
          <p className="metric-value">{repairOrderCount}</p>
          <p className="metric-note">Total jobs currently in the system.</p>
        </article>
        <article className="card">
          <p className="metric-label">RO Parts</p>
          <p className="metric-value">{roPartCount}</p>
          <p className="metric-note">Line-item parts attached to repair orders.</p>
        </article>
        <article className="card">
          <p className="metric-label">Inventory Items</p>
          <p className="metric-value">{inventoryCount}</p>
          <p className="metric-note">Local parts catalog records.</p>
        </article>
        <article className="card">
          <p className="metric-label">Supported Imports</p>
          <p className="metric-value">3</p>
          <p className="metric-note">JSON, CSV, and pipe-delimited text.</p>
        </article>
      </section>

      {params.error === "missing-file" ? (
        <section className="card alert-card">
          <h3>Import failed</h3>
          <p className="section-copy">Choose an EMS file before running import.</p>
        </section>
      ) : null}

      {importSucceeded ? (
        <section className="card">
          <h3>Import summary</h3>
          <div className="metric-grid">
            <article>
              <p className="metric-label">File</p>
              <p className="metric-note">{params.fileName}</p>
            </article>
            <article>
              <p className="metric-label">Repair Orders</p>
              <p className="metric-value">{readNumber(params.importedRepairOrders)}</p>
            </article>
            <article>
              <p className="metric-label">Imported Parts</p>
              <p className="metric-value">{readNumber(params.importedParts)}</p>
            </article>
            <article>
              <p className="metric-label">Needs Ordering</p>
              <p className="metric-value">{readNumber(params.needsOrderingParts)}</p>
            </article>
          </div>
          <p className="section-copy">
            Matched inventory parts: {readNumber(params.matchedInventoryParts)}. Pending allocation
            parts: {readNumber(params.pendingAllocationParts)}.
          </p>
        </section>
      ) : null}

      <section className="content-grid">
        <article className="card">
          <h3>Import EMS file</h3>
          <p className="section-copy">
            First version supports practical export formats while the exact CCC ONE shop export
            layout is finalized. Imported parts are marked as present in EMS.
          </p>
          <form action={importEmsFile} className="form">
            <div className="field">
              <label htmlFor="emsFile">EMS export file</label>
              <input
                accept=".csv,.json,.txt,.dat,.ems"
                id="emsFile"
                name="emsFile"
                required
                type="file"
              />
            </div>
            <button className="button" type="submit">
              Import EMS File
            </button>
          </form>
        </article>

        <aside className="card">
          <h3>Export data</h3>
          <p className="section-copy">
            Download CSV exports for backup, review, or handoff to another system.
          </p>
          <div className="button-row">
            <a className="button" href="/api/ems/export/repair-orders">
              Export ROs + Parts
            </a>
            <a className="button secondary" href="/api/ems/export/inventory">
              Export Inventory
            </a>
          </div>
        </aside>
      </section>

      <section className="card">
        <h3>Accepted starter formats</h3>
        <div className="content-grid">
          <div>
            <h4>CSV headers</h4>
            <p className="section-copy">
              roNumber, customerName, vin, vehicleYearMakeModel, partNumber, description,
              quantityRequested, cccListPrice, costPrice
            </p>
          </div>
          <div>
            <h4>Pipe-delimited text</h4>
            <p className="section-copy">
              RO|RO-1001|Customer Name|VIN|2024 Tesla Model Y
              <br />
              PART|1081401-E0-D|Front fender left|1|450.00|275.00
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
