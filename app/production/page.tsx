import type { Prisma } from "@prisma/client";
import { RoPartStatus } from "@prisma/client";
import Link from "next/link";
import { formatDateTime } from "@/lib/formatDate";
import { prisma } from "@/lib/prisma";
import { approveStockAllocation, rejectStockAllocation } from "./actions";

export const dynamic = "force-dynamic";

type ProductionSearchParams = Promise<{
  error?: string;
  partNumber?: string;
  q?: string;
  quantity?: string;
  roNumber?: string;
  success?: string;
}>;

const currencyFormatter = new Intl.NumberFormat("en-US", {
  currency: "USD",
  style: "currency"
});

function getString(value: string | undefined) {
  return value?.trim() ?? "";
}

function formatCurrency(value: Prisma.Decimal | number) {
  return currencyFormatter.format(Number(value));
}

function buildWhere(q: string): Prisma.RoPartWhereInput {
  const where: Prisma.RoPartWhereInput = {
    status: RoPartStatus.PENDING_STOCK_ALLOCATION
  };

  if (q) {
    where.OR = [
      { partNumber: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { repairOrder: { roNumber: { contains: q, mode: "insensitive" } } },
      { repairOrder: { customerName: { contains: q, mode: "insensitive" } } },
      { repairOrder: { vin: { contains: q, mode: "insensitive" } } },
      { repairOrder: { vehicleYearMakeModel: { contains: q, mode: "insensitive" } } }
    ];
  }

  return where;
}

function successMessage(params: Awaited<ProductionSearchParams>) {
  if (params.success === "approved") {
    return `Approved ${params.quantity ?? ""} ${params.partNumber ?? "part"} for ${
      params.roNumber ?? "repair order"
    }. Inventory was deducted.`;
  }

  if (params.success === "rejected") {
    return `Moved ${params.partNumber ?? "part"} for ${
      params.roNumber ?? "repair order"
    } to the ordering queue.`;
  }

  return null;
}

function errorMessage(params: Awaited<ProductionSearchParams>) {
  if (params.error === "insufficient-stock") {
    return `Not enough stock for ${params.partNumber ?? "that part"} on ${
      params.roNumber ?? "that repair order"
    }. The part was moved to Needs Ordering.`;
  }

  if (params.error === "not-pending") {
    return "That part is no longer pending stock allocation.";
  }

  if (params.error === "not-found") {
    return "That pending allocation part was not found.";
  }

  if (params.error === "missing-part") {
    return "No pending allocation part was selected.";
  }

  return null;
}

export default async function ProductionQueuePage({
  searchParams
}: {
  searchParams: ProductionSearchParams;
}) {
  const params = await searchParams;
  const q = getString(params.q);
  const where = buildWhere(q);

  const [pendingParts, recentProcessed, allPendingCount] = await Promise.all([
    prisma.roPart.findMany({
      include: {
        repairOrder: true
      },
      orderBy: [{ createdAt: "asc" }],
      take: 100,
      where
    }),
    prisma.roPart.findMany({
      include: {
        repairOrder: true
      },
      orderBy: [{ updatedAt: "desc" }],
      take: 15,
      where: {
        status: {
          in: [RoPartStatus.ALLOCATED, RoPartStatus.NEEDS_ORDERING]
        }
      }
    }),
    prisma.roPart.count({
      where: {
        status: RoPartStatus.PENDING_STOCK_ALLOCATION
      }
    })
  ]);
  const inventoryItems = await prisma.inventory.findMany({
    where: {
      partNumber: {
        in: [...new Set(pendingParts.map((part) => part.partNumber))]
      }
    }
  });
  const inventoryByPartNumber = new Map(inventoryItems.map((item) => [item.partNumber, item]));
  const inStockPendingCount = pendingParts.filter((part) => {
    const inventoryItem = inventoryByPartNumber.get(part.partNumber);
    return (inventoryItem?.quantityOnHand ?? 0) >= part.quantityRequested;
  }).length;
  const shortStockPendingCount = pendingParts.length - inStockPendingCount;
  const pendingValue = pendingParts.reduce(
    (total, part) => total + part.quantityRequested * Number(part.cccListPrice),
    0
  );
  const success = successMessage(params);
  const error = errorMessage(params);

  return (
    <div className="page-stack">
      <section className="hero">
        <div>
          <p className="eyebrow">Production manager approval queue</p>
          <h2>Approve stock use before inventory is deducted.</h2>
          <p>
            Review parts that technicians or EMS imports matched to stock. Approval allocates the
            part to the RO and deducts inventory; rejection sends it to the ordering queue.
          </p>
        </div>
        <div className="button-row">
          <Link className="button secondary" href="/repair-orders">
            Repair Orders
          </Link>
          <Link className="button secondary" href="/ordering">
            Ordering Queue
          </Link>
        </div>
      </section>

      {success ? (
        <section className="card success-card">
          <h3>Queue updated</h3>
          <p className="section-copy">{success}</p>
        </section>
      ) : null}

      {error ? (
        <section className="card alert-card">
          <h3>Approval issue</h3>
          <p className="section-copy">{error}</p>
        </section>
      ) : null}

      <section className="metric-grid" aria-label="Production queue metrics">
        <article className="card alert-card">
          <p className="metric-label">Pending Allocation</p>
          <p className="metric-value">{allPendingCount}</p>
          <p className="metric-note">All parts waiting for production approval.</p>
        </article>
        <article className="card">
          <p className="metric-label">Enough Stock</p>
          <p className="metric-value">{inStockPendingCount}</p>
          <p className="metric-note">Visible queue items that can be approved now.</p>
        </article>
        <article className="card">
          <p className="metric-label">Short Stock</p>
          <p className="metric-value">{shortStockPendingCount}</p>
          <p className="metric-note">Visible queue items likely needing ordering.</p>
        </article>
        <article className="card">
          <p className="metric-label">Pending Value</p>
          <p className="metric-value">{formatCurrency(pendingValue)}</p>
          <p className="metric-note">CCC list value in this queue view.</p>
        </article>
      </section>

      <section className="card">
        <h3>Filter approval queue</h3>
        <form className="filter-grid">
          <div className="field wide-field">
            <label htmlFor="q">Search RO, customer, VIN, vehicle, or part</label>
            <input defaultValue={q} id="q" name="q" type="search" />
          </div>
          <div className="button-row">
            <button className="button" type="submit">
              Search
            </button>
            <Link className="button secondary" href="/production">
              Clear
            </Link>
          </div>
        </form>
      </section>

      <section className="card">
        <h3>Pending stock allocation</h3>
        <div className="approval-list">
          {pendingParts.length === 0 ? (
            <p className="section-copy">No pending stock allocation items match this view.</p>
          ) : null}
          {pendingParts.map((part) => {
            const inventoryItem = inventoryByPartNumber.get(part.partNumber);
            const quantityOnHand = inventoryItem?.quantityOnHand ?? 0;
            const canApprove = quantityOnHand >= part.quantityRequested;

            return (
              <article className="approval-card" key={part.id}>
                <div className="ro-card-header">
                  <div>
                    <p className="eyebrow">
                      {part.repairOrder.roNumber} / {part.partNumber}
                    </p>
                    <h3>{part.description ?? inventoryItem?.description ?? "No description"}</h3>
                    <p className="section-copy">
                      {part.repairOrder.vehicleYearMakeModel ?? "Vehicle not set"} / VIN{" "}
                      {part.repairOrder.vin}
                    </p>
                  </div>
                  <div className="button-row">
                    <span className={`badge ${canApprove ? "success" : "danger"}`}>
                      Stock {quantityOnHand}
                    </span>
                    <span className="badge warning">Requested {part.quantityRequested}</span>
                    <span className="badge">{formatCurrency(part.cccListPrice)}</span>
                  </div>
                </div>

                <div className="content-grid">
                  <div>
                    <p className="section-copy">
                      Source: {part.addedByUser}. EMS: {part.isInEms ? "yes" : "no"}. Physically
                      used: {part.isPhysicallyUsed ? "yes" : "no"}.
                    </p>
                    <p className="metric-note">
                      Bin: {inventoryItem?.binLocation ?? "not set"} / Reorder point:{" "}
                      {inventoryItem?.reorderPoint ?? 0}
                    </p>
                  </div>
                  <div className="button-row">
                    <form action={approveStockAllocation}>
                      <input name="partId" type="hidden" value={part.id} />
                      <button className="button" type="submit">
                        Approve and Deduct
                      </button>
                    </form>
                    <form action={rejectStockAllocation}>
                      <input name="partId" type="hidden" value={part.id} />
                      <button className="button secondary" type="submit">
                        Move to Ordering
                      </button>
                    </form>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="card">
        <h3>Recently processed</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>RO</th>
                <th>Part</th>
                <th>Status</th>
                <th>Qty Allocated</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {recentProcessed.length === 0 ? (
                <tr>
                  <td colSpan={5}>No recently processed allocation decisions yet.</td>
                </tr>
              ) : null}
              {recentProcessed.map((part) => (
                <tr key={part.id}>
                  <td>{part.repairOrder.roNumber}</td>
                  <td>{part.partNumber}</td>
                  <td>
                    <span
                      className={`badge ${
                        part.status === RoPartStatus.ALLOCATED ? "success" : "warning"
                      }`}
                    >
                      {part.status === RoPartStatus.ALLOCATED ? "Allocated" : "Needs Ordering"}
                    </span>
                  </td>
                  <td>{part.quantityAllocated}</td>
                  <td>{formatDateTime(part.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
