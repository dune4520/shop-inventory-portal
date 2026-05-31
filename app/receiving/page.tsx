import Link from "next/link";
import { VendorInvoiceStatus } from "@prisma/client";
import { formatDate } from "@/lib/formatDate";
import { prisma } from "@/lib/prisma";
import { uploadVendorInvoice } from "./actions";

export const dynamic = "force-dynamic";

type ReceivingSearchParams = Promise<{
  error?: string;
  status?: string;
  success?: string;
}>;

const statusLabels: Record<VendorInvoiceStatus, string> = {
  APPROVED: "Approved",
  NEEDS_REVIEW: "Needs Review",
  REJECTED: "Rejected"
};

function statusBadgeClass(status: VendorInvoiceStatus) {
  if (status === VendorInvoiceStatus.APPROVED) {
    return "success";
  }

  if (status === VendorInvoiceStatus.REJECTED) {
    return "danger";
  }

  return "warning";
}

function formatDate(value: Date | null) {
  return value ? value.toLocaleDateString() : "—";
}

export default async function ReceivingPage({
  searchParams
}: {
  searchParams: ReceivingSearchParams;
}) {
  const params = await searchParams;
  const statusFilter =
    params.status && Object.values(VendorInvoiceStatus).includes(params.status as VendorInvoiceStatus)
      ? (params.status as VendorInvoiceStatus)
      : undefined;

  const [invoices, repairOrders, pendingCount, approvedCount] = await Promise.all([
    prisma.vendorInvoice.findMany({
      include: {
        lines: true,
        repairOrder: true
      },
      orderBy: {
        createdAt: "desc"
      },
      take: 50,
      where: statusFilter ? { status: statusFilter } : undefined
    }),
    prisma.repairOrder.findMany({
      orderBy: {
        roNumber: "asc"
      },
      select: {
        id: true,
        customerName: true,
        roNumber: true
      },
      take: 200,
      where: {
        status: "ACTIVE"
      }
    }),
    prisma.vendorInvoice.count({
      where: {
        status: VendorInvoiceStatus.NEEDS_REVIEW
      }
    }),
    prisma.vendorInvoice.count({
      where: {
        status: VendorInvoiceStatus.APPROVED
      }
    })
  ]);

  return (
    <div className="page-stack">
      <section className="hero">
        <div>
          <p className="eyebrow">Vendor receiving</p>
          <h2>Scan or upload vendor invoices to receive parts into inventory.</h2>
          <p>
            Upload a photo or PDF of a vendor packing slip or invoice. OCR extracts line items for
            review before parts are safely posted into inventory and matched to repair orders.
          </p>
        </div>
        <div className="button-row">
          <Link className="button secondary" href="/ordering">
            Ordering Queue
          </Link>
          <Link className="button secondary" href="/inventory">
            Inventory
          </Link>
        </div>
      </section>

      <section className="metric-grid" aria-label="Receiving metrics">
        <article className="card">
          <p className="metric-label">Needs Review</p>
          <p className="metric-value">{pendingCount}</p>
          <p className="metric-note">Invoices waiting for parts manager approval.</p>
        </article>
        <article className="card">
          <p className="metric-label">Approved</p>
          <p className="metric-value">{approvedCount}</p>
          <p className="metric-note">Invoices posted into inventory.</p>
        </article>
        <article className="card">
          <p className="metric-label">Supported Uploads</p>
          <p className="metric-value">PDF + Image</p>
          <p className="metric-note">PDF text extraction and image OCR via Tesseract.</p>
        </article>
      </section>

      {params.error ? (
        <section className="card alert-card">
          <h3>Receiving error</h3>
          <p className="section-copy">{params.error}</p>
        </section>
      ) : null}

      <section className="content-grid">
        <article className="card">
          <h3>Upload vendor invoice</h3>
          <p className="section-copy">
            Choose a PDF, JPG, or PNG vendor invoice. Optionally link the delivery to an active
            repair order to improve RO part matching.
          </p>
          <form action={uploadVendorInvoice} className="form" encType="multipart/form-data">
            <div className="field">
              <label htmlFor="invoiceFile">Invoice file</label>
              <input
                accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,.csv,image/*,application/pdf"
                id="invoiceFile"
                name="invoiceFile"
                required
                type="file"
              />
            </div>
            <div className="field">
              <label htmlFor="roId">Repair order (optional)</label>
              <select defaultValue="" id="roId" name="roId">
                <option value="">No RO selected</option>
                {repairOrders.map((repairOrder) => (
                  <option key={repairOrder.id} value={repairOrder.id}>
                    {repairOrder.roNumber}
                    {repairOrder.customerName ? ` — ${repairOrder.customerName}` : ""}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="notes">Receiving notes (optional)</label>
              <textarea id="notes" name="notes" rows={3} />
            </div>
            <button className="button" type="submit">
              Upload and Run OCR
            </button>
          </form>
        </article>

        <aside className="card">
          <h3>Review workflow</h3>
          <ol className="section-copy">
            <li>Upload a vendor invoice photo or PDF.</li>
            <li>OCR extracts vendor, PO, and line items.</li>
            <li>Review and correct part numbers, quantities, and RO matches.</li>
            <li>Approve to post quantities into inventory and mark matched RO parts arrived.</li>
          </ol>
        </aside>
      </section>

      <section className="card">
        <div className="button-row">
          <h3>Recent vendor invoices</h3>
          <div className="button-row">
            <Link
              className={`button secondary${!statusFilter ? "" : ""}`}
              href="/receiving"
            >
              All
            </Link>
            <Link className="button secondary" href="/receiving?status=NEEDS_REVIEW">
              Needs Review
            </Link>
            <Link className="button secondary" href="/receiving?status=APPROVED">
              Approved
            </Link>
            <Link className="button secondary" href="/receiving?status=REJECTED">
              Rejected
            </Link>
          </div>
        </div>

        {invoices.length === 0 ? (
          <p className="section-copy">No vendor invoices uploaded yet.</p>
        ) : (
          <div className="receiving-list">
            {invoices.map((invoice) => (
              <article className="receiving-card" key={invoice.id}>
                <div className="receiving-card-header">
                  <div>
                    <p className="metric-label">
                      {invoice.vendorName ?? "Unknown vendor"} · {invoice.fileName}
                    </p>
                    <h4>
                      {invoice.invoiceNumber ? `Invoice ${invoice.invoiceNumber}` : "Invoice pending review"}
                    </h4>
                    <p className="section-copy">
                      PO {invoice.poNumber ?? "—"} · RO{" "}
                      {invoice.repairOrder?.roNumber ?? "—"} · {invoice.lines.length} line(s)
                    </p>
                  </div>
                  <span className={`badge ${statusBadgeClass(invoice.status)}`}>
                    {statusLabels[invoice.status]}
                  </span>
                </div>
                <div className="button-row">
                  <p className="metric-note">
                    Uploaded {formatDate(invoice.createdAt)} by {invoice.uploadedBy ?? "system"}
                  </p>
                  <Link className="button secondary" href={`/receiving/${invoice.id}`}>
                    {invoice.status === VendorInvoiceStatus.NEEDS_REVIEW ? "Review" : "View"}
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
