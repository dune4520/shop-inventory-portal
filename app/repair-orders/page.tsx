const repairOrders = [
  {
    roNumber: "RO-10482",
    customer: "A. Martinez",
    vehicle: "2024 Tesla Model Y",
    vin: "7SAYGDEE0PA123456",
    status: "Active",
    leakage: "$57.00"
  },
  {
    roNumber: "RO-10491",
    customer: "B. Chen",
    vehicle: "2023 Rivian R1T",
    vin: "7FCTGAAL1PN123456",
    status: "Awaiting Estimate Alignment",
    leakage: "$326.40"
  },
  {
    roNumber: "RO-10503",
    customer: "C. Patel",
    vehicle: "2022 Lucid Air",
    vin: "50EA1GBA7NA123456",
    status: "Active",
    leakage: "$145.25"
  }
];

export default function RepairOrdersPage() {
import type { Prisma } from "@prisma/client";
import { RepairOrderStatus, RoPartStatus } from "@prisma/client";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import {
  addRepairOrderPart,
  createRepairOrder,
  updateRepairOrder,
  updateRepairOrderPart
} from "./actions";

export const dynamic = "force-dynamic";

type RepairOrderSearchParams = Promise<{
  q?: string;
  status?: string;
  leakageOnly?: string;
}>;

const currencyFormatter = new Intl.NumberFormat("en-US", {
  currency: "USD",
  style: "currency"
});

const roStatusLabels: Record<RepairOrderStatus, string> = {
  ACTIVE: "Active",
  AWAITING_ESTIMATE_ALIGNMENT: "Awaiting Estimate Alignment",
  CLOSED: "Closed"
};

const partStatusLabels: Record<RoPartStatus, string> = {
  PENDING_MATCH: "Pending Match",
  PENDING_STOCK_ALLOCATION: "Pending Stock Allocation",
  ALLOCATED: "Allocated",
  NEEDS_ORDERING: "Needs Ordering",
  ORDERED: "Ordered",
  ARRIVED: "Arrived"
};

type RepairOrderWithParts = Prisma.RepairOrderGetPayload<{
  include: {
    parts: {
      orderBy: [{ createdAt: "desc" }];
    };
  };
}>;

function getString(value: string | undefined) {
  return value?.trim() ?? "";
}

function formatCurrency(value: number | Prisma.Decimal) {
  return currencyFormatter.format(Number(value));
}

function moneyInputValue(value: Prisma.Decimal) {
  return value.toFixed(2);
}

function dateInputValue(value: Date | null) {
  return value ? value.toISOString().slice(0, 10) : "";
}

function calculateLeakage(parts: RepairOrderWithParts["parts"]) {
  return parts
    .filter((part) => part.isPhysicallyUsed && !part.isInEms)
    .reduce((total, part) => total + part.quantityRequested * Number(part.cccListPrice), 0);
}

function buildRepairOrderWhere({
  q,
  status
}: {
  q: string;
  status: string;
}): Prisma.RepairOrderWhereInput {
  const where: Prisma.RepairOrderWhereInput = {};

  if (q) {
    where.OR = [
      { roNumber: { contains: q, mode: "insensitive" } },
      { customerName: { contains: q, mode: "insensitive" } },
      { vin: { contains: q, mode: "insensitive" } },
      { vehicleYearMakeModel: { contains: q, mode: "insensitive" } },
      { parts: { some: { partNumber: { contains: q, mode: "insensitive" } } } },
      { parts: { some: { description: { contains: q, mode: "insensitive" } } } }
    ];
  }

export default function RepairOrdersPage() {
import type { Prisma } from "@prisma/client";
import { RepairOrderStatus, RoPartStatus } from "@prisma/client";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import {
  addRepairOrderPart,
  createRepairOrder,
  updateRepairOrder,
  updateRepairOrderPart
} from "./actions";

export const dynamic = "force-dynamic";

type RepairOrderSearchParams = Promise<{
  q?: string;
  status?: string;
  leakageOnly?: string;
}>;

const currencyFormatter = new Intl.NumberFormat("en-US", {
  currency: "USD",
  style: "currency"
});

const roStatusLabels: Record<RepairOrderStatus, string> = {
  ACTIVE: "Active",
  AWAITING_ESTIMATE_ALIGNMENT: "Awaiting Estimate Alignment",
  CLOSED: "Closed"
};

const partStatusLabels: Record<RoPartStatus, string> = {
  PENDING_MATCH: "Pending Match",
  PENDING_STOCK_ALLOCATION: "Pending Stock Allocation",
  ALLOCATED: "Allocated",
  NEEDS_ORDERING: "Needs Ordering",
  ORDERED: "Ordered",
  ARRIVED: "Arrived"
};

type RepairOrderWithParts = Prisma.RepairOrderGetPayload<{
  include: {
    parts: {
      orderBy: [{ createdAt: "desc" }];
    };
  };
}>;

function getString(value: string | undefined) {
  return value?.trim() ?? "";
}

function formatCurrency(value: number | Prisma.Decimal) {
  return currencyFormatter.format(Number(value));
}

function moneyInputValue(value: Prisma.Decimal) {
  return value.toFixed(2);
}

function dateInputValue(value: Date | null) {
  return value ? value.toISOString().slice(0, 10) : "";
}

function calculateLeakage(parts: RepairOrderWithParts["parts"]) {
  return parts
    .filter((part) => part.isPhysicallyUsed && !part.isInEms)
    .reduce((total, part) => total + part.quantityRequested * Number(part.cccListPrice), 0);
}

function buildRepairOrderWhere({
  q,
  status
}: {
  q: string;
  status: string;
}): Prisma.RepairOrderWhereInput {
  const where: Prisma.RepairOrderWhereInput = {};

  if (q) {
    where.OR = [
      { roNumber: { contains: q, mode: "insensitive" } },
      { customerName: { contains: q, mode: "insensitive" } },
      { vin: { contains: q, mode: "insensitive" } },
      { vehicleYearMakeModel: { contains: q, mode: "insensitive" } },
      { parts: { some: { partNumber: { contains: q, mode: "insensitive" } } } },
      { parts: { some: { description: { contains: q, mode: "insensitive" } } } }
    ];
  }

  if (Object.values(RepairOrderStatus).includes(status as RepairOrderStatus)) {
    where.status = status as RepairOrderStatus;
  }

  return where;
}

export default async function RepairOrdersPage({
  searchParams
}: {
  searchParams: RepairOrderSearchParams;
}) {
  const params = await searchParams;
  const q = getString(params.q);
  const status = getString(params.status);
  const leakageOnly = params.leakageOnly === "1";
  const where = buildRepairOrderWhere({ q, status });

  const [totalCount, openCount, allOrdersForMetrics, queriedOrders] = await Promise.all([
    prisma.repairOrder.count(),
    prisma.repairOrder.count({ where: { status: RepairOrderStatus.ACTIVE } }),
    prisma.repairOrder.findMany({
      include: { parts: true }
    }),
    prisma.repairOrder.findMany({
      include: {
        parts: {
          orderBy: [{ createdAt: "desc" }]
        }
      },
      orderBy: [{ updatedAt: "desc" }, { roNumber: "asc" }],
      take: 75,
      where
    })
  ]);

  const totalLeakage = allOrdersForMetrics.reduce(
    (total, order) => total + calculateLeakage(order.parts),
    0
  );
  const needsOrderingCount = allOrdersForMetrics.reduce(
    (total, order) =>
      total + order.parts.filter((part) => part.status === RoPartStatus.NEEDS_ORDERING).length,
    0
  );
  const pendingAllocationCount = allOrdersForMetrics.reduce(
    (total, order) =>
      total +
      order.parts.filter((part) => part.status === RoPartStatus.PENDING_STOCK_ALLOCATION).length,
    0
  );
  const repairOrders = leakageOnly
    ? queriedOrders.filter((order) => calculateLeakage(order.parts) > 0)
    : queriedOrders;

  return (
    <div className="page-stack">
      <section className="hero">
        <div>
          <p className="eyebrow">Repair order audit queue</p>
          <h2>Match every part used against the latest estimate.</h2>
          <p>
            Repair orders connect CCC ONE EMS imports, physical stock allocation, procurement
            tracking, and the final leakage reconciliation gate.
            Repair orders are now connected to PostgreSQL. Create jobs, attach parts, update
            allocation/order status, and track leakage when used parts are missing from EMS.
          </p>
        </div>
      </section>

      <section className="card">
        <h3>Open repair orders</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>RO Number</th>
                <th>Customer</th>
                <th>Vehicle</th>
                <th>VIN</th>
                <th>Status</th>
                <th>Leakage</th>
              </tr>
            </thead>
            <tbody>
              {repairOrders.map((order) => (
                <tr key={order.roNumber}>
                  <td>{order.roNumber}</td>
                  <td>{order.customer}</td>
                  <td>{order.vehicle}</td>
                  <td>{order.vin}</td>
                  <td>
                    <span
                      className={`badge ${
                        order.status === "Awaiting Estimate Alignment" ? "danger" : "success"
                      }`}
                    >
                      {order.status}
                    </span>
                  </td>
                  <td>
                    <span className="badge danger">{order.leakage}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
      <section className="metric-grid" aria-label="Repair order metrics">
        <article className="card">
          <p className="metric-label">Total ROs</p>
          <p className="metric-value">{totalCount}</p>
          <p className="metric-note">All repair orders in PostgreSQL.</p>
        </article>
        <article className="card">
          <p className="metric-label">Open ROs</p>
          <p className="metric-value">{openCount}</p>
          <p className="metric-note">Currently active jobs.</p>
        </article>
        <article className="card">
          <p className="metric-label">Needs Ordering</p>
          <p className="metric-value">{needsOrderingCount}</p>
          <p className="metric-note">
            RO parts in the ordering queue. Pending allocation: {pendingAllocationCount}.
          </p>
        </article>
        <article className="card alert-card">
          <p className="metric-label">Unsubmitted Leakage</p>
          <p className="metric-value">{formatCurrency(totalLeakage)}</p>
          <p className="metric-note">Used parts missing from EMS.</p>
        </article>
      </section>

      <section className="card">
        <h3>Search repair orders</h3>
        <form className="filter-grid">
          <div className="field wide-field">
            <label htmlFor="q">RO, customer, VIN, vehicle, part</label>
            <input defaultValue={q} id="q" name="q" placeholder="RO-1001, VIN, part..." type="search" />
          </div>
          <div className="field">
            <label htmlFor="status">RO status</label>
            <select defaultValue={status} id="status" name="status">
              <option value="">All statuses</option>
              {Object.values(RepairOrderStatus).map((value) => (
                <option key={value} value={value}>
                  {roStatusLabels[value]}
                </option>
              ))}
            </select>
          </div>
          <label className="checkbox-field" htmlFor="leakageOnly">
            <input
              defaultChecked={leakageOnly}
              id="leakageOnly"
              name="leakageOnly"
              type="checkbox"
              value="1"
            />
            Leakage only
          </label>
          <div className="button-row">
            <button className="button" type="submit">
              Search
            </button>
            <Link className="button secondary" href="/repair-orders">
              Clear
            </Link>
          </div>
        </form>
      </section>

      <section className="card">
        <h3>Create or update repair order</h3>
        <p className="section-copy">
          If the RO number already exists, this form updates the repair order header.
        </p>
        <form action={createRepairOrder} className="inventory-form-grid">
          <div className="field">
            <label htmlFor="roNumber">RO number</label>
            <input id="roNumber" name="roNumber" required />
          </div>
          <div className="field">
            <label htmlFor="customerName">Customer</label>
            <input id="customerName" name="customerName" />
          </div>
          <div className="field">
            <label htmlFor="vin">VIN</label>
            <input id="vin" maxLength={17} name="vin" required />
          </div>
          <div className="field">
            <label htmlFor="vehicleYearMakeModel">Vehicle</label>
            <input id="vehicleYearMakeModel" name="vehicleYearMakeModel" />
          </div>
          <div className="field">
            <label htmlFor="statusAdd">Status</label>
            <select defaultValue={RepairOrderStatus.ACTIVE} id="statusAdd" name="status">
              {Object.values(RepairOrderStatus).map((value) => (
                <option key={value} value={value}>
                  {roStatusLabels[value]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="targetCompletionDate">Target completion</label>
            <input id="targetCompletionDate" name="targetCompletionDate" type="date" />
          </div>
          <div className="form-actions">
            <button className="button" type="submit">
              Save RO
            </button>
          </div>
        </form>
      </section>

      {repairOrders.length > 0 ? (
        <section className="card">
          <h3>Add part to repair order</h3>
          <form action={addRepairOrderPart} className="inventory-form-grid">
            <div className="field">
              <label htmlFor="roId">Repair order</label>
              <select id="roId" name="roId" required>
                {repairOrders.map((order) => (
                  <option key={order.id} value={order.id}>
                    {order.roNumber} - {order.vehicleYearMakeModel ?? order.vin}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="partNumber">Part number</label>
              <input id="partNumber" name="partNumber" required />
            </div>
            <div className="field wide-field">
              <label htmlFor="description">Description</label>
              <input id="description" name="description" />
            </div>
            <div className="field">
              <label htmlFor="quantityRequested">Requested</label>
              <input defaultValue="1" id="quantityRequested" min="1" name="quantityRequested" type="number" />
            </div>
            <div className="field">
              <label htmlFor="quantityAllocated">Allocated</label>
              <input defaultValue="0" id="quantityAllocated" min="0" name="quantityAllocated" type="number" />
            </div>
            <div className="field">
              <label htmlFor="costPrice">Cost price</label>
              <input defaultValue="0.00" id="costPrice" min="0" name="costPrice" step="0.01" type="number" />
            </div>
            <div className="field">
              <label htmlFor="cccListPrice">CCC list</label>
              <input defaultValue="0.00" id="cccListPrice" min="0" name="cccListPrice" step="0.01" type="number" />
            </div>
            <div className="field">
              <label htmlFor="partStatusAdd">Part status</label>
              <select defaultValue={RoPartStatus.PENDING_MATCH} id="partStatusAdd" name="status">
                {Object.values(RoPartStatus).map((value) => (
                  <option key={value} value={value}>
                    {partStatusLabels[value]}
                  </option>
                ))}
              </select>
            </div>
            <label className="checkbox-field" htmlFor="isInEms">
              <input id="isInEms" name="isInEms" type="checkbox" />
              In EMS
            </label>
            <label className="checkbox-field" htmlFor="isPhysicallyUsed">
              <input id="isPhysicallyUsed" name="isPhysicallyUsed" type="checkbox" />
              Physically used
            </label>
            <input name="addedByUser" type="hidden" value="Manual Entry" />
            <div className="form-actions">
              <button className="button" type="submit">
                Add Part
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <section className="card">
        <h3>Live repair orders</h3>
        <div className="ro-list">
          {repairOrders.length === 0 ? (
            <p className="section-copy">No repair orders match the current filters.</p>
          ) : null}
          {repairOrders.map((order) => {
            const leakage = calculateLeakage(order.parts);
            const allocatedCount = order.parts.filter(
              (part) => part.status === RoPartStatus.ALLOCATED
            ).length;
            const needsOrdering = order.parts.filter(
              (part) => part.status === RoPartStatus.NEEDS_ORDERING
            ).length;

            return (
              <article className="ro-card" key={order.id}>
                <div className="ro-card-header">
                  <div>
                    <p className="eyebrow">{order.roNumber}</p>
                    <h3>{order.vehicleYearMakeModel ?? "Vehicle not set"}</h3>
                    <p className="section-copy">
                      {order.customerName ?? "No customer"} / VIN {order.vin}
                    </p>
                  </div>
                  <div className="button-row">
                    <span
                      className={`badge ${
                        order.status === RepairOrderStatus.AWAITING_ESTIMATE_ALIGNMENT
                          ? "danger"
                          : order.status === RepairOrderStatus.CLOSED
                            ? "success"
                            : "warning"
                      }`}
                    >
                      {roStatusLabels[order.status]}
                    </span>
                  </td>
                  <td>
                    <span className="badge danger">{order.leakage}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
      <section className="metric-grid" aria-label="Repair order metrics">
        <article className="card">
          <p className="metric-label">Total ROs</p>
          <p className="metric-value">{totalCount}</p>
          <p className="metric-note">All repair orders in PostgreSQL.</p>
        </article>
        <article className="card">
          <p className="metric-label">Open ROs</p>
          <p className="metric-value">{openCount}</p>
          <p className="metric-note">Currently active jobs.</p>
        </article>
        <article className="card">
          <p className="metric-label">Needs Ordering</p>
          <p className="metric-value">{needsOrderingCount}</p>
          <p className="metric-note">
            RO parts in the ordering queue. Pending allocation: {pendingAllocationCount}.
          </p>
        </article>
        <article className="card alert-card">
          <p className="metric-label">Unsubmitted Leakage</p>
          <p className="metric-value">{formatCurrency(totalLeakage)}</p>
          <p className="metric-note">Used parts missing from EMS.</p>
        </article>
      </section>

      <section className="card">
        <h3>Search repair orders</h3>
        <form className="filter-grid">
          <div className="field wide-field">
            <label htmlFor="q">RO, customer, VIN, vehicle, part</label>
            <input defaultValue={q} id="q" name="q" placeholder="RO-1001, VIN, part..." type="search" />
          </div>
          <div className="field">
            <label htmlFor="status">RO status</label>
            <select defaultValue={status} id="status" name="status">
              <option value="">All statuses</option>
              {Object.values(RepairOrderStatus).map((value) => (
                <option key={value} value={value}>
                  {roStatusLabels[value]}
                </option>
              ))}
            </select>
          </div>
          <label className="checkbox-field" htmlFor="leakageOnly">
            <input
              defaultChecked={leakageOnly}
              id="leakageOnly"
              name="leakageOnly"
              type="checkbox"
              value="1"
            />
            Leakage only
          </label>
          <div className="button-row">
            <button className="button" type="submit">
              Search
            </button>
            <Link className="button secondary" href="/repair-orders">
              Clear
            </Link>
          </div>
        </form>
      </section>

      <section className="card">
        <h3>Create or update repair order</h3>
        <p className="section-copy">
          If the RO number already exists, this form updates the repair order header.
        </p>
        <form action={createRepairOrder} className="inventory-form-grid">
          <div className="field">
            <label htmlFor="roNumber">RO number</label>
            <input id="roNumber" name="roNumber" required />
          </div>
          <div className="field">
            <label htmlFor="customerName">Customer</label>
            <input id="customerName" name="customerName" />
          </div>
          <div className="field">
            <label htmlFor="vin">VIN</label>
            <input id="vin" maxLength={17} name="vin" required />
          </div>
          <div className="field">
            <label htmlFor="vehicleYearMakeModel">Vehicle</label>
            <input id="vehicleYearMakeModel" name="vehicleYearMakeModel" />
          </div>
          <div className="field">
            <label htmlFor="statusAdd">Status</label>
            <select defaultValue={RepairOrderStatus.ACTIVE} id="statusAdd" name="status">
              {Object.values(RepairOrderStatus).map((value) => (
                <option key={value} value={value}>
                  {roStatusLabels[value]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="targetCompletionDate">Target completion</label>
            <input id="targetCompletionDate" name="targetCompletionDate" type="date" />
          </div>
          <div className="form-actions">
            <button className="button" type="submit">
              Save RO
            </button>
          </div>
        </form>
      </section>

      {repairOrders.length > 0 ? (
        <section className="card">
          <h3>Add part to repair order</h3>
          <form action={addRepairOrderPart} className="inventory-form-grid">
            <div className="field">
              <label htmlFor="roId">Repair order</label>
              <select id="roId" name="roId" required>
                {repairOrders.map((order) => (
                  <option key={order.id} value={order.id}>
                    {order.roNumber} - {order.vehicleYearMakeModel ?? order.vin}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="partNumber">Part number</label>
              <input id="partNumber" name="partNumber" required />
            </div>
            <div className="field wide-field">
              <label htmlFor="description">Description</label>
              <input id="description" name="description" />
            </div>
            <div className="field">
              <label htmlFor="quantityRequested">Requested</label>
              <input defaultValue="1" id="quantityRequested" min="1" name="quantityRequested" type="number" />
            </div>
            <div className="field">
              <label htmlFor="quantityAllocated">Allocated</label>
              <input defaultValue="0" id="quantityAllocated" min="0" name="quantityAllocated" type="number" />
            </div>
            <div className="field">
              <label htmlFor="costPrice">Cost price</label>
              <input defaultValue="0.00" id="costPrice" min="0" name="costPrice" step="0.01" type="number" />
            </div>
            <div className="field">
              <label htmlFor="cccListPrice">CCC list</label>
              <input defaultValue="0.00" id="cccListPrice" min="0" name="cccListPrice" step="0.01" type="number" />
            </div>
            <div className="field">
              <label htmlFor="partStatusAdd">Part status</label>
              <select defaultValue={RoPartStatus.PENDING_MATCH} id="partStatusAdd" name="status">
                {Object.values(RoPartStatus).map((value) => (
                  <option key={value} value={value}>
                    {partStatusLabels[value]}
                  </option>
                ))}
              </select>
            </div>
            <label className="checkbox-field" htmlFor="isInEms">
              <input id="isInEms" name="isInEms" type="checkbox" />
              In EMS
            </label>
            <label className="checkbox-field" htmlFor="isPhysicallyUsed">
              <input id="isPhysicallyUsed" name="isPhysicallyUsed" type="checkbox" />
              Physically used
            </label>
            <input name="addedByUser" type="hidden" value="Manual Entry" />
            <div className="form-actions">
              <button className="button" type="submit">
                Add Part
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <section className="card">
        <h3>Live repair orders</h3>
        <div className="ro-list">
          {repairOrders.length === 0 ? (
            <p className="section-copy">No repair orders match the current filters.</p>
          ) : null}
          {repairOrders.map((order) => {
            const leakage = calculateLeakage(order.parts);
            const allocatedCount = order.parts.filter(
              (part) => part.status === RoPartStatus.ALLOCATED
            ).length;
            const needsOrdering = order.parts.filter(
              (part) => part.status === RoPartStatus.NEEDS_ORDERING
            ).length;

            return (
              <article className="ro-card" key={order.id}>
                <div className="ro-card-header">
                  <div>
                    <p className="eyebrow">{order.roNumber}</p>
                    <h3>{order.vehicleYearMakeModel ?? "Vehicle not set"}</h3>
                    <p className="section-copy">
                      {order.customerName ?? "No customer"} / VIN {order.vin}
                    </p>
                  </div>
                  <div className="button-row">
                    <span
                      className={`badge ${
                        order.status === RepairOrderStatus.AWAITING_ESTIMATE_ALIGNMENT
                          ? "danger"
                          : order.status === RepairOrderStatus.CLOSED
                            ? "success"
                            : "warning"
                      }`}
                    >
                      {roStatusLabels[order.status]}
                    </span>
                    <span className={`badge ${leakage > 0 ? "danger" : "success"}`}>
                      Leakage {formatCurrency(leakage)}
                    </span>
                  </div>
                </div>

                <div className="metric-grid">
                  <div>
                    <p className="metric-label">Parts</p>
                    <p className="metric-value">{order.parts.length}</p>
                  </div>
                  <div>
                    <p className="metric-label">Allocated</p>
                    <p className="metric-value">{allocatedCount}</p>
                  </div>
                  <div>
                    <p className="metric-label">Needs Ordering</p>
                    <p className="metric-value">{needsOrdering}</p>
                  </div>
                  <div>
                    <p className="metric-label">Pending Allocation</p>
                    <p className="metric-value">
                      {
                        order.parts.filter(
                          (part) => part.status === RoPartStatus.PENDING_STOCK_ALLOCATION
                        ).length
                      }
                    </p>
                  </div>
                </div>

                <form action={updateRepairOrder} className="compact-form-grid">
                  <input name="id" type="hidden" value={order.id} />
                  <div className="field">
                    <label htmlFor={`customer-${order.id}`}>Customer</label>
                    <input
                      defaultValue={order.customerName ?? ""}
                      id={`customer-${order.id}`}
                      name="customerName"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`vin-${order.id}`}>VIN</label>
                    <input defaultValue={order.vin} id={`vin-${order.id}`} maxLength={17} name="vin" />
                  </div>
                  <div className="field">
                    <label htmlFor={`vehicle-${order.id}`}>Vehicle</label>
                    <input
                      defaultValue={order.vehicleYearMakeModel ?? ""}
                      id={`vehicle-${order.id}`}
                      name="vehicleYearMakeModel"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`status-${order.id}`}>Status</label>
                    <select defaultValue={order.status} id={`status-${order.id}`} name="status">
                      {Object.values(RepairOrderStatus).map((value) => (
                        <option key={value} value={value}>
                          {roStatusLabels[value]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor={`target-${order.id}`}>Target completion</label>
                    <input
                      defaultValue={dateInputValue(order.targetCompletionDate)}
                      id={`target-${order.id}`}
                      name="targetCompletionDate"
                      type="date"
                    />
                  </div>
                  <div className="form-actions">
                    <button className="button secondary" type="submit">
                      Save RO
                    </button>
                  </div>
                </form>

                <div className="part-list">
                  <h4>RO parts</h4>
                  {order.parts.length === 0 ? (
                    <p className="section-copy">No parts attached to this repair order yet.</p>
                  ) : null}
                  {order.parts.map((part) => {
                    const partLeakage =
                      part.isPhysicallyUsed && !part.isInEms
                        ? part.quantityRequested * Number(part.cccListPrice)
                        : 0;

                    return (
                      <form action={updateRepairOrderPart} className="part-row" key={part.id}>
                        <input name="id" type="hidden" value={part.id} />
                        <div>
                          <strong>{part.partNumber}</strong>
                          <input defaultValue={part.description ?? ""} name="description" />
                        </div>
                        <input
                          aria-label={`Quantity requested for ${part.partNumber}`}
                          defaultValue={part.quantityRequested}
                          min="1"
                          name="quantityRequested"
                          type="number"
                        />
                        <input
                          aria-label={`Quantity allocated for ${part.partNumber}`}
                          defaultValue={part.quantityAllocated}
                          min="0"
                          name="quantityAllocated"
                          type="number"
                        />
                        <input
                          aria-label={`Cost price for ${part.partNumber}`}
                          defaultValue={moneyInputValue(part.costPrice)}
                          min="0"
                          name="costPrice"
                          step="0.01"
                          type="number"
                        />
                        <input
                          aria-label={`CCC list price for ${part.partNumber}`}
                          defaultValue={moneyInputValue(part.cccListPrice)}
                          min="0"
                          name="cccListPrice"
                          step="0.01"
                          type="number"
                        />
                        <select aria-label={`Status for ${part.partNumber}`} defaultValue={part.status} name="status">
                          {Object.values(RoPartStatus).map((value) => (
                            <option key={value} value={value}>
                              {partStatusLabels[value]}
                            </option>
                          ))}
                        </select>
                        <label className="checkbox-field">
                          <input defaultChecked={part.isInEms} name="isInEms" type="checkbox" />
                          EMS
                        </label>
                        <label className="checkbox-field">
                          <input
                            defaultChecked={part.isPhysicallyUsed}
                            name="isPhysicallyUsed"
                            type="checkbox"
                          />
                          Used
                        </label>
                        <input
                          aria-label={`Purchase order for ${part.partNumber}`}
                          defaultValue={part.purchaseOrderNumber ?? ""}
                          name="purchaseOrderNumber"
                          placeholder="PO #"
                        />
                        <input
                          aria-label={`Procurement source for ${part.partNumber}`}
                          defaultValue={part.procurementSource ?? ""}
                          name="procurementSource"
                          placeholder="Vendor"
                        />
                        <input
                          aria-label={`Estimated delivery for ${part.partNumber}`}
                          defaultValue={dateInputValue(part.estimatedDelivery)}
                          name="estimatedDelivery"
                          type="date"
                        />
                        <label className="checkbox-field">
                          <input defaultChecked={part.isDelayed} name="isDelayed" type="checkbox" />
                          Delayed
                        </label>
                        <div className="part-row-actions">
                          <span className={`badge ${partLeakage > 0 ? "danger" : "success"}`}>
                            {partLeakage > 0 ? formatCurrency(partLeakage) : "No leak"}
                          </span>
                          <button className="button secondary" type="submit">
                            Save
                          </button>
                        </div>
                      </form>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
