import type { Prisma } from "@prisma/client";
import { RoPartStatus } from "@prisma/client";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { markOrderingQueueItem, updateOrderingQueueItem } from "./actions";

export const dynamic = "force-dynamic";

type OrderingSearchParams = Promise<{
  delayedOnly?: string;
  q?: string;
  status?: string;
}>;

type OrderingPart = Prisma.RoPartGetPayload<{
  include: {
    repairOrder: true;
  };
}>;

const currencyFormatter = new Intl.NumberFormat("en-US", {
  currency: "USD",
  style: "currency"
});

const orderingStatuses = [
  RoPartStatus.NEEDS_ORDERING,
  RoPartStatus.ORDERED,
  RoPartStatus.ARRIVED
] as const;

const statusLabels: Record<(typeof orderingStatuses)[number], string> = {
  ARRIVED: "Arrived",
  NEEDS_ORDERING: "Needs Ordering",
  ORDERED: "Ordered"
};

function getString(value: string | undefined) {
  return value?.trim() ?? "";
}

function formatCurrency(value: Prisma.Decimal | number) {
  return currencyFormatter.format(Number(value));
}

function dateInputValue(value: Date | null) {
  return value ? value.toISOString().slice(0, 10) : "";
}

function formatDate(value: Date | null) {
  return value ? value.toLocaleDateString() : "No ETA";
}

function isPastDue(value: Date | null) {
  if (!value) {
    return false;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return value < today;
}

function buildWhere({
  delayedOnly,
  q,
  status
}: {
  delayedOnly: boolean;
  q: string;
  status: string;
}): Prisma.RoPartWhereInput {
  const where: Prisma.RoPartWhereInput = {
    status: {
      in: [...orderingStatuses]
    }
  };

  if (orderingStatuses.includes(status as (typeof orderingStatuses)[number])) {
    where.status = status as RoPartStatus;
  }

  if (delayedOnly) {
    where.OR = [{ isDelayed: true }, { estimatedDelivery: { lt: new Date() } }];
  }

  if (q) {
    where.AND = [
      {
        OR: [
          { partNumber: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
          { purchaseOrderNumber: { contains: q, mode: "insensitive" } },
          { procurementSource: { contains: q, mode: "insensitive" } },
          { repairOrder: { roNumber: { contains: q, mode: "insensitive" } } },
          { repairOrder: { customerName: { contains: q, mode: "insensitive" } } },
          { repairOrder: { vin: { contains: q, mode: "insensitive" } } },
          { repairOrder: { vehicleYearMakeModel: { contains: q, mode: "insensitive" } } }
        ]
      }
    ];
  }

  return where;
}

function statusBadgeClass(part: OrderingPart) {
  if (part.status === RoPartStatus.ARRIVED) {
    return "success";
  }

  if (part.isDelayed || isPastDue(part.estimatedDelivery)) {
    return "danger";
  }

  return "warning";
}

export default async function OrderingPage({
  searchParams
}: {
  searchParams: OrderingSearchParams;
}) {
  const params = await searchParams;
  const q = getString(params.q);
  const status = getString(params.status);
  const delayedOnly = params.delayedOnly === "1";
  const where = buildWhere({ delayedOnly, q, status });

  const [allOrderingParts, orderingParts] = await Promise.all([
    prisma.roPart.findMany({
      select: {
        cccListPrice: true,
        estimatedDelivery: true,
        isDelayed: true,
        quantityRequested: true,
        status: true
      },
      where: {
        status: {
          in: [...orderingStatuses]
        }
      }
    }),
    prisma.roPart.findMany({
      include: {
        repairOrder: true
      },
      orderBy: [{ updatedAt: "desc" }, { partNumber: "asc" }],
      take: 100,
      where
    })
  ]);

  const needsOrderingCount = allOrderingParts.filter(
    (part) => part.status === RoPartStatus.NEEDS_ORDERING
  ).length;
  const orderedCount = allOrderingParts.filter((part) => part.status === RoPartStatus.ORDERED).length;
  const arrivedCount = allOrderingParts.filter((part) => part.status === RoPartStatus.ARRIVED).length;
  const delayedCount = allOrderingParts.filter(
    (part) => part.isDelayed || isPastDue(part.estimatedDelivery)
  ).length;
  const orderingValue = allOrderingParts.reduce(
    (total, part) => total + part.quantityRequested * Number(part.cccListPrice),
    0
  );

  return (
    <div className="page-stack">
      <section className="hero">
        <div>
          <p className="eyebrow">Parts ordering queue</p>
          <h2>Track parts that need ordering, vendor follow-up, and arrivals.</h2>
          <p>
            This queue is driven by RO parts marked Needs Ordering, Ordered, or Arrived. Update PO
            numbers, vendors, ETAs, carrier status, and delay flags from one screen.
          </p>
        </div>
        <div className="button-row">
          <Link className="button secondary" href="/repair-orders">
            Repair Orders
          </Link>
          <Link className="button secondary" href="/ems">
            CCC EMS
          </Link>
        </div>
      </section>

      <section className="metric-grid" aria-label="Ordering metrics">
        <article className="card alert-card">
          <p className="metric-label">Needs Ordering</p>
          <p className="metric-value">{needsOrderingCount}</p>
          <p className="metric-note">Parts awaiting PO/vendor action.</p>
        </article>
        <article className="card">
          <p className="metric-label">Ordered</p>
          <p className="metric-value">{orderedCount}</p>
          <p className="metric-note">Parts ordered but not arrived.</p>
        </article>
        <article className="card">
          <p className="metric-label">Arrived</p>
          <p className="metric-value">{arrivedCount}</p>
          <p className="metric-note">Parts received for jobs.</p>
        </article>
        <article className="card">
          <p className="metric-label">Queue Value</p>
          <p className="metric-value">{formatCurrency(orderingValue)}</p>
          <p className="metric-note">CCC list value represented in the queue.</p>
        </article>
      </section>

      <section className="card">
        <h3>Filter ordering queue</h3>
        <form className="filter-grid">
          <div className="field wide-field">
            <label htmlFor="q">Search RO, customer, VIN, part, vendor, PO</label>
            <input defaultValue={q} id="q" name="q" type="search" />
          </div>
          <div className="field">
            <label htmlFor="status">Ordering status</label>
            <select defaultValue={status} id="status" name="status">
              <option value="">All ordering statuses</option>
              {orderingStatuses.map((value) => (
                <option key={value} value={value}>
                  {statusLabels[value]}
                </option>
              ))}
            </select>
          </div>
          <label className="checkbox-field" htmlFor="delayedOnly">
            <input
              defaultChecked={delayedOnly}
              id="delayedOnly"
              name="delayedOnly"
              type="checkbox"
              value="1"
            />
            Delayed/past due only ({delayedCount})
          </label>
          <div className="button-row">
            <button className="button" type="submit">
              Search
            </button>
            <Link className="button secondary" href="/ordering">
              Clear
            </Link>
          </div>
        </form>
      </section>

      <section className="card">
        <h3>Live ordering queue</h3>
        <div className="ordering-list">
          {orderingParts.length === 0 ? (
            <p className="section-copy">No ordering queue parts match the current filters.</p>
          ) : null}
          {orderingParts.map((part) => (
            <article className="ordering-card" key={part.id}>
              <div className="ro-card-header">
                <div>
                  <p className="eyebrow">
                    {part.repairOrder.roNumber} / {part.partNumber}
                  </p>
                  <h3>{part.description ?? "No description"}</h3>
                  <p className="section-copy">
                    {part.repairOrder.vehicleYearMakeModel ?? "Vehicle not set"} / VIN{" "}
                    {part.repairOrder.vin}
                  </p>
                </div>
                <div className="button-row">
                  <span className={`badge ${statusBadgeClass(part)}`}>
                    {statusLabels[part.status as (typeof orderingStatuses)[number]]}
                  </span>
                  <span className={`badge ${part.isDelayed ? "danger" : "success"}`}>
                    {part.isDelayed || isPastDue(part.estimatedDelivery) ? "Delayed" : "On Track"}
                  </span>
                  <span className="badge">{formatDate(part.estimatedDelivery)}</span>
                </div>
              </div>

              <form action={updateOrderingQueueItem} className="ordering-form-grid">
                <input name="id" type="hidden" value={part.id} />
                <div className="field">
                  <label htmlFor={`status-${part.id}`}>Status</label>
                  <select defaultValue={part.status} id={`status-${part.id}`} name="status">
                    {orderingStatuses.map((value) => (
                      <option key={value} value={value}>
                        {statusLabels[value]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor={`po-${part.id}`}>PO number</label>
                  <input
                    defaultValue={part.purchaseOrderNumber ?? ""}
                    id={`po-${part.id}`}
                    name="purchaseOrderNumber"
                  />
                </div>
                <div className="field">
                  <label htmlFor={`vendor-${part.id}`}>Vendor/source</label>
                  <input
                    defaultValue={part.procurementSource ?? ""}
                    id={`vendor-${part.id}`}
                    name="procurementSource"
                    placeholder="Dealer, PartsTrader, CollisionLink..."
                  />
                </div>
                <div className="field">
                  <label htmlFor={`eta-${part.id}`}>ETA</label>
                  <input
                    defaultValue={dateInputValue(part.estimatedDelivery)}
                    id={`eta-${part.id}`}
                    name="estimatedDelivery"
                    type="date"
                  />
                </div>
                <div className="field">
                  <label htmlFor={`carrier-${part.id}`}>Carrier status</label>
                  <input
                    defaultValue={part.carrierStatus}
                    id={`carrier-${part.id}`}
                    name="carrierStatus"
                  />
                </div>
                <label className="checkbox-field" htmlFor={`delay-${part.id}`}>
                  <input
                    defaultChecked={part.isDelayed}
                    id={`delay-${part.id}`}
                    name="isDelayed"
                    type="checkbox"
                  />
                  Delayed
                </label>
                <div className="ordering-actions">
                  <button className="button secondary" type="submit">
                    Save
                  </button>
                </div>
              </form>

              <div className="button-row">
                <form action={markOrderingQueueItem}>
                  <input name="id" type="hidden" value={part.id} />
                  <input name="status" type="hidden" value={RoPartStatus.ORDERED} />
                  <button className="button secondary" type="submit">
                    Mark Ordered
                  </button>
                </form>
                <form action={markOrderingQueueItem}>
                  <input name="id" type="hidden" value={part.id} />
                  <input name="status" type="hidden" value={RoPartStatus.ARRIVED} />
                  <button className="button" type="submit">
                    Mark Arrived
                  </button>
                </form>
                <span className="metric-note">
                  Qty {part.quantityRequested} / CCC {formatCurrency(part.cccListPrice)}
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
