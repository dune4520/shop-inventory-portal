import Link from "next/link";
import { notFound } from "next/navigation";
import { RoPartStatus, VendorInvoiceStatus } from "@prisma/client";
import { formatDate } from "@/lib/formatDate";
import { prisma } from "@/lib/prisma";
import {
  approveVendorInvoice,
  rejectVendorInvoice,
  updateVendorInvoiceReview
} from "../actions";

export const dynamic = "force-dynamic";

type ReviewSearchParams = Promise<{
  error?: string;
  posted?: string;
  success?: string;
}>;

const currencyFormatter = new Intl.NumberFormat("en-US", {
  currency: "USD",
  style: "currency"
});

const statusLabels: Record<VendorInvoiceStatus, string> = {
  APPROVED: "Approved",
  NEEDS_REVIEW: "Needs Review",
  REJECTED: "Rejected"
};

function formatCurrency(value: { toString(): string } | number) {
  return currencyFormatter.format(Number(value));
}

function formatDateInput(value: Date | null) {
  return value ? value.toISOString().slice(0, 10) : "";
}

function formatDate(value: Date | null) {
  return value ? value.toLocaleDateString() : "—";
}

function messageForParams(params: {
  error?: string;
  posted?: string;
  success?: string;
}) {
  if (params.success === "uploaded") {
    return "Invoice uploaded and OCR parsed. Review the extracted lines before approving.";
  }

  if (params.success === "saved") {
    return "Review changes saved.";
  }

  if (params.success === "approved") {
    return `Invoice approved. ${params.posted ?? "0"} line(s) posted into inventory.`;
  }

  if (params.success === "rejected") {
    return "Invoice rejected. No inventory changes were made.";
  }

  if (params.error === "already-processed") {
    return "This invoice has already been approved or rejected.";
  }

  if (params.error === "no-lines") {
    return "Cannot approve an invoice with no included line items.";
  }

  if (params.error) {
    return `Action failed: ${params.error}`;
  }

  return null;
}

export default async function ReceivingReviewPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: ReviewSearchParams;
}) {
  const { id } = await params;
  const invoiceId = Number.parseInt(id, 10);
  const query = await searchParams;

  if (!Number.isFinite(invoiceId)) {
    notFound();
  }

  const invoice = await prisma.vendorInvoice.findUnique({
    include: {
      lines: {
        include: {
          matchedRoPart: {
            include: {
              repairOrder: true
            }
          }
        },
        orderBy: {
          lineNumber: "asc"
        }
      },
      repairOrder: true
    },
    where: { id: invoiceId }
  });

  if (!invoice) {
    notFound();
  }

  const [repairOrders, candidateRoParts] = await Promise.all([
    prisma.repairOrder.findMany({
      orderBy: {
        roNumber: "asc"
      },
      select: {
        customerName: true,
        id: true,
        roNumber: true
      },
      take: 200,
      where: {
        status: "ACTIVE"
      }
    }),
    prisma.roPart.findMany({
      include: {
        repairOrder: true
      },
      orderBy: {
        updatedAt: "desc"
      },
      take: 300,
      where: {
        status: {
          in: [RoPartStatus.ORDERED, RoPartStatus.NEEDS_ORDERING, RoPartStatus.ARRIVED]
        }
      }
    })
  ]);

  const flashMessage = messageForParams(query);
  const isEditable = invoice.status === VendorInvoiceStatus.NEEDS_REVIEW;
  const includedTotal = invoice.lines
    .filter((line) => line.isIncluded)
    .reduce((sum, line) => sum + Number(line.lineTotal), 0);

  return (
    <div className="page-stack">
      <section className="hero">
        <div>
          <p className="eyebrow">Invoice review</p>
          <h2>
            {invoice.vendorName ?? "Vendor invoice"} ·{" "}
            {invoice.invoiceNumber ?? `#${invoice.id}`}
          </h2>
          <p>
            Confirm OCR results, match lines to repair order parts, then approve to safely post
            received quantities into inventory.
          </p>
        </div>
        <div className="button-row">
          <Link className="button secondary" href="/receiving">
            Back to Receiving
          </Link>
        </div>
      </section>

      {flashMessage ? (
        <section
          className={`card ${query.success ? "success-card" : query.error ? "alert-card" : ""}`}
        >
          <p className="section-copy">{flashMessage}</p>
        </section>
      ) : null}

      <section className="metric-grid" aria-label="Invoice summary">
        <article className="card">
          <p className="metric-label">Status</p>
          <p className="metric-value">{statusLabels[invoice.status]}</p>
        </article>
        <article className="card">
          <p className="metric-label">Line Items</p>
          <p className="metric-value">{invoice.lines.length}</p>
        </article>
        <article className="card">
          <p className="metric-label">Included Total</p>
          <p className="metric-value">{formatCurrency(includedTotal)}</p>
        </article>
        <article className="card">
          <p className="metric-label">Source File</p>
          <p className="metric-note">{invoice.fileName}</p>
        </article>
      </section>

      <section className="card">
        <h3>Invoice header</h3>
        <form action={updateVendorInvoiceReview} className="form">
          <input name="invoiceId" type="hidden" value={invoice.id} />
          <div className="receiving-review-grid">
            <div className="field">
              <label htmlFor="vendorName">Vendor</label>
              <input
                defaultValue={invoice.vendorName ?? ""}
                disabled={!isEditable}
                id="vendorName"
                name="vendorName"
              />
            </div>
            <div className="field">
              <label htmlFor="invoiceNumber">Invoice number</label>
              <input
                defaultValue={invoice.invoiceNumber ?? ""}
                disabled={!isEditable}
                id="invoiceNumber"
                name="invoiceNumber"
              />
            </div>
            <div className="field">
              <label htmlFor="invoiceDate">Invoice date</label>
              <input
                defaultValue={formatDateInput(invoice.invoiceDate)}
                disabled={!isEditable}
                id="invoiceDate"
                name="invoiceDate"
                type="date"
              />
            </div>
            <div className="field">
              <label htmlFor="poNumber">PO number</label>
              <input
                defaultValue={invoice.poNumber ?? ""}
                disabled={!isEditable}
                id="poNumber"
                name="poNumber"
              />
            </div>
            <div className="field">
              <label htmlFor="roId">Repair order</label>
              <select defaultValue={invoice.roId ?? ""} disabled={!isEditable} id="roId" name="roId">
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
              <label htmlFor="notes">Notes</label>
              <input defaultValue={invoice.notes ?? ""} disabled={!isEditable} id="notes" name="notes" />
            </div>
          </div>

          <h3>Line items</h3>
          <div className="receiving-line-list">
            {invoice.lines.map((line) => {
              const prefix = `line-${line.id}-`;

              return (
                <article className="receiving-line-card" key={line.id}>
                  <div className="receiving-line-grid">
                    <div className="field">
                      <label htmlFor={`${prefix}partNumber`}>Part number</label>
                      <input
                        defaultValue={line.partNumber}
                        disabled={!isEditable}
                        id={`${prefix}partNumber`}
                        name={`${prefix}partNumber`}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={`${prefix}description`}>Description</label>
                      <input
                        defaultValue={line.description ?? ""}
                        disabled={!isEditable}
                        id={`${prefix}description`}
                        name={`${prefix}description`}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={`${prefix}quantity`}>Qty</label>
                      <input
                        defaultValue={line.quantity}
                        disabled={!isEditable}
                        id={`${prefix}quantity`}
                        min={1}
                        name={`${prefix}quantity`}
                        type="number"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={`${prefix}unitCost`}>Unit cost</label>
                      <input
                        defaultValue={Number(line.unitCost).toFixed(2)}
                        disabled={!isEditable}
                        id={`${prefix}unitCost`}
                        name={`${prefix}unitCost`}
                        step="0.01"
                        type="number"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={`${prefix}lineTotal`}>Line total</label>
                      <input
                        defaultValue={Number(line.lineTotal).toFixed(2)}
                        disabled={!isEditable}
                        id={`${prefix}lineTotal`}
                        name={`${prefix}lineTotal`}
                        step="0.01"
                        type="number"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={`${prefix}matchedRoPartId`}>Match RO part</label>
                      <select
                        defaultValue={line.matchedRoPartId ?? ""}
                        disabled={!isEditable}
                        id={`${prefix}matchedRoPartId`}
                        name={`${prefix}matchedRoPartId`}
                      >
                        <option value="">No match</option>
                        {candidateRoParts.map((roPart) => (
                          <option key={roPart.id} value={roPart.id}>
                            {roPart.repairOrder.roNumber} · {roPart.partNumber} · {roPart.status}
                          </option>
                        ))}
                      </select>
                    </div>
                    <label className="checkbox-field">
                      <input
                        defaultChecked={line.isIncluded}
                        disabled={!isEditable}
                        name={`${prefix}isIncluded`}
                        type="checkbox"
                      />
                      Include in posting
                    </label>
                  </div>
                  <p className="metric-note">
                    Match confidence: {line.matchConfidence ?? "none"}
                    {line.matchedRoPart
                      ? ` · Current match ${line.matchedRoPart.repairOrder.roNumber} / ${line.matchedRoPart.partNumber}`
                      : ""}
                    {line.postedAt ? ` · Posted ${formatDate(line.postedAt)}` : ""}
                  </p>
                </article>
              );
            })}
          </div>

          {isEditable ? (
            <div className="button-row">
              <button className="button secondary" type="submit">
                Save Review Changes
              </button>
            </div>
          ) : null}
        </form>
      </section>

      {invoice.rawOcrText ? (
        <section className="card">
          <h3>OCR extracted text</h3>
          <pre className="ocr-preview">{invoice.rawOcrText}</pre>
        </section>
      ) : null}

      {isEditable ? (
        <section className="content-grid">
          <article className="card">
            <h3>Approve receiving</h3>
            <p className="section-copy">
              Posts included line quantities into inventory, updates cost when provided, and marks
              matched RO parts as arrived. This action cannot be undone from the UI.
            </p>
            <form action={approveVendorInvoice}>
              <input name="invoiceId" type="hidden" value={invoice.id} />
              <button className="button" type="submit">
                Approve and Post to Inventory
              </button>
            </form>
          </article>

          <article className="card alert-card">
            <h3>Reject invoice</h3>
            <p className="section-copy">
              Reject when OCR results are unusable or the delivery should not be posted.
            </p>
            <form action={rejectVendorInvoice} className="form">
              <input name="invoiceId" type="hidden" value={invoice.id} />
              <div className="field">
                <label htmlFor="rejectedReason">Reason (optional)</label>
                <input id="rejectedReason" name="rejectedReason" />
              </div>
              <button className="button secondary" type="submit">
                Reject Invoice
              </button>
            </form>
          </article>
        </section>
      ) : (
        <section className="card">
          <h3>Processing result</h3>
          <p className="section-copy">
            {invoice.status === VendorInvoiceStatus.APPROVED
              ? `Approved by ${invoice.approvedBy ?? "system"} on ${formatDate(invoice.approvedAt)}.`
              : `Rejected${invoice.rejectedReason ? `: ${invoice.rejectedReason}` : "."}`}
          </p>
        </section>
      )}
    </div>
  );
}
