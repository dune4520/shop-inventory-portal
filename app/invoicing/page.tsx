import { InvoiceStatus } from "@prisma/client";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { createInvoiceFromRepairOrder, syncInvoiceWithQuickBooks } from "./actions";

export const dynamic = "force-dynamic";

type InvoicingSearchParams = Promise<{
  error?: string;
  invoiceId?: string;
  invoiceNumber?: string;
  success?: string;
}>;

const currencyFormatter = new Intl.NumberFormat("en-US", {
  currency: "USD",
  style: "currency"
});

const statusLabels: Record<InvoiceStatus, string> = {
  DRAFT: "Draft",
  ERROR: "Error",
  READY: "Ready",
  SYNCED: "Synced"
};

function formatCurrency(value: number | { toString(): string }) {
  return currencyFormatter.format(Number(value));
}

function quickBooksReady() {
  return Boolean(
    process.env.QUICKBOOKS_REALM_ID &&
      process.env.QUICKBOOKS_ACCESS_TOKEN &&
      (process.env.QUICKBOOKS_ITEM_ID || process.env.QUICKBOOKS_INCOME_ACCOUNT_ID)
  );
}

function successMessage(success: string | undefined, invoiceNumber: string | undefined) {
  if (success === "created") {
    return `${invoiceNumber ?? "Invoice"} is ready for review and QuickBooks sync.`;
  }

  if (success === "synced") {
    return `${invoiceNumber ?? "Invoice"} synced to QuickBooks.`;
  }

  return null;
}

function errorMessage(error: string | undefined) {
  if (error === "missing-ro") return "No repair order was selected.";
  if (error === "ro-not-found") return "The selected repair order was not found.";
  if (error === "no-parts") return "That repair order has no parts to invoice.";
  if (error === "missing-invoice") return "No invoice was selected.";
  if (error === "invoice-not-found") return "The selected invoice was not found.";
  if (error === "quickbooks-sync") return "QuickBooks sync failed. Check the invoice error below.";
  return null;
}

export default async function InvoicingPage({
  searchParams
}: {
  searchParams: InvoicingSearchParams;
}) {
  const params = await searchParams;
  const [repairOrders, invoices] = await Promise.all([
    prisma.repairOrder.findMany({
      include: {
        parts: {
          orderBy: [{ createdAt: "asc" }]
        }
      },
      orderBy: [{ updatedAt: "desc" }, { roNumber: "asc" }],
      take: 100
    }),
    prisma.invoice.findMany({
      include: {
        lines: true,
        repairOrder: true
      },
      orderBy: [{ updatedAt: "desc" }],
      take: 100
    })
  ]);
  const invoiceByRoId = new Map(invoices.map((invoice) => [invoice.roId, invoice]));
  const readyForSync = invoices.filter((invoice) => invoice.status === InvoiceStatus.READY).length;
  const syncedCount = invoices.filter((invoice) => invoice.status === InvoiceStatus.SYNCED).length;
  const errorCount = invoices.filter((invoice) => invoice.status === InvoiceStatus.ERROR).length;
  const invoiceTotal = invoices.reduce((total, invoice) => total + Number(invoice.total), 0);
  const success = successMessage(params.success, params.invoiceNumber);
  const error = errorMessage(params.error);
  const qbReady = quickBooksReady();

  return (
    <div className="page-stack">
      <section className="hero">
        <div>
          <p className="eyebrow">Invoicing and QuickBooks</p>
          <h2>Create RO parts invoices and sync them to QuickBooks.</h2>
          <p>
            Build local invoice snapshots from repair order parts, then create or update the
            matching QuickBooks customer and invoice using the RO invoice number.
          </p>
        </div>
        <div className="button-row">
          <Link className="button secondary" href="/repair-orders">
            Repair Orders
          </Link>
          <Link className="button secondary" href="/notifications">
            Notifications
          </Link>
        </div>
      </section>

      {success ? (
        <section className="card success-card">
          <h3>Invoice updated</h3>
          <p className="section-copy">{success}</p>
        </section>
      ) : null}

      {error ? (
        <section className="card alert-card">
          <h3>Invoice issue</h3>
          <p className="section-copy">{error}</p>
        </section>
      ) : null}

      <section className="metric-grid" aria-label="Invoice metrics">
        <article className="card">
          <p className="metric-label">Invoices</p>
          <p className="metric-value">{invoices.length}</p>
          <p className="metric-note">Local invoice snapshots.</p>
        </article>
        <article className="card">
          <p className="metric-label">Ready</p>
          <p className="metric-value">{readyForSync}</p>
          <p className="metric-note">Ready for QuickBooks sync.</p>
        </article>
        <article className="card">
          <p className="metric-label">Synced</p>
          <p className="metric-value">{syncedCount}</p>
          <p className="metric-note">Invoices linked to QuickBooks.</p>
        </article>
        <article className={`card ${errorCount > 0 ? "alert-card" : ""}`}>
          <p className="metric-label">Invoice Value</p>
          <p className="metric-value">{formatCurrency(invoiceTotal)}</p>
          <p className="metric-note">Local total, errors: {errorCount}.</p>
        </article>
      </section>

      <section className={`card ${qbReady ? "success-card" : "alert-card"}`}>
        <h3>QuickBooks connection status</h3>
        <p className="section-copy">
          {qbReady
            ? "QuickBooks environment variables appear ready for invoice sync."
            : "QuickBooks sync needs REALM ID, ACCESS TOKEN, and either QUICKBOOKS_ITEM_ID or QUICKBOOKS_INCOME_ACCOUNT_ID."}
        </p>
      </section>

      <section className="card">
        <h3>Create new invoice</h3>
        <p className="section-copy">
          Select a repair order to create or refresh its local invoice. The invoice uses all RO
          parts and the CCC list price as the invoice line price.
        </p>
        <form action={createInvoiceFromRepairOrder} className="compact-form-grid">
          <div className="field wide-field">
            <label htmlFor="roId">Repair order</label>
            <select id="roId" name="roId" required>
              {repairOrders.length === 0 ? <option value="">No repair orders available</option> : null}
              {repairOrders.map((order) => {
                const existingInvoice = invoiceByRoId.get(order.id);
                const previewTotal = order.parts.reduce(
                  (total, part) => total + part.quantityRequested * Number(part.cccListPrice),
                  0
                );

                return (
                  <option key={order.id} value={order.id}>
                    {order.roNumber} - {order.customerName ?? "No customer"} -{" "}
                    {formatCurrency(previewTotal)}
                    {existingInvoice ? " - refresh existing invoice" : ""}
                  </option>
                );
              })}
            </select>
          </div>
          <div className="form-actions">
            <button className="button" disabled={repairOrders.length === 0} type="submit">
              Create / Refresh Invoice
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <h3>Create invoices from repair orders</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>RO</th>
                <th>Customer</th>
                <th>Vehicle</th>
                <th>Parts</th>
                <th>Preview Total</th>
                <th>Local Invoice</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {repairOrders.map((order) => {
                const existingInvoice = invoiceByRoId.get(order.id);
                const previewTotal = order.parts.reduce(
                  (total, part) => total + part.quantityRequested * Number(part.cccListPrice),
                  0
                );

                return (
                  <tr key={order.id}>
                    <td>{order.roNumber}</td>
                    <td>{order.customerName ?? "No customer"}</td>
                    <td>{order.vehicleYearMakeModel ?? order.vin}</td>
                    <td>{order.parts.length}</td>
                    <td>{formatCurrency(previewTotal)}</td>
                    <td>
                      {existingInvoice ? (
                        <span className={`badge ${existingInvoice.status === "ERROR" ? "danger" : "success"}`}>
                          {statusLabels[existingInvoice.status]}
                        </span>
                      ) : (
                        "Not created"
                      )}
                    </td>
                    <td>
                      <form action={createInvoiceFromRepairOrder}>
                        <input name="roId" type="hidden" value={order.id} />
                        <button className="button secondary" type="submit">
                          {existingInvoice ? "Refresh Invoice" : "Create Invoice"}
                        </button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h3>Local invoices</h3>
        <div className="invoice-list">
          {invoices.length === 0 ? (
            <p className="section-copy">No local invoices have been created yet.</p>
          ) : null}
          {invoices.map((invoice) => (
            <article className="invoice-card" key={invoice.id}>
              <div className="ro-card-header">
                <div>
                  <p className="eyebrow">{invoice.invoiceNumber}</p>
                  <h3>{invoice.customerName ?? invoice.repairOrder.customerName ?? "No customer"}</h3>
                  <p className="section-copy">
                    RO {invoice.repairOrder.roNumber} / VIN {invoice.repairOrder.vin}
                  </p>
                </div>
                <div className="button-row">
                  <span className={`badge ${invoice.status === "ERROR" ? "danger" : "success"}`}>
                    {statusLabels[invoice.status]}
                  </span>
                  <span className="badge">{formatCurrency(invoice.total)}</span>
                </div>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Part</th>
                      <th>Description</th>
                      <th>Qty</th>
                      <th>Unit</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoice.lines.map((line) => (
                      <tr key={line.id}>
                        <td>{line.partNumber}</td>
                        <td>{line.description ?? "Part"}</td>
                        <td>{line.quantity}</td>
                        <td>{formatCurrency(line.unitPrice)}</td>
                        <td>{formatCurrency(line.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {invoice.errorMessage ? (
                <p className="form-message error">{invoice.errorMessage}</p>
              ) : null}

              <div className="button-row">
                <form action={syncInvoiceWithQuickBooks}>
                  <input name="invoiceId" type="hidden" value={invoice.id} />
                  <button className="button" disabled={!qbReady} type="submit">
                    Sync to QuickBooks
                  </button>
                </form>
                {invoice.qbInvoiceId ? (
                  <span className="metric-note">
                    QB Invoice {invoice.qbInvoiceId}, Customer {invoice.qbCustomerId}
                  </span>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
