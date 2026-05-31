const queueItems = [
  {
    ro: "RO-10482",
    task: "Scan clips and fasteners pulled for front bumper",
    vehicle: "Tesla Model Y"
  },
  {
    ro: "RO-10503",
    task: "Attach high-voltage warning labels to RO",
    vehicle: "Lucid Air"
  }
];

export default function TechQueuePage() {
import { RepairOrderStatus, RoPartStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { markPartPhysicallyUsed, recordTechnicianPartUse } from "./actions";
import { BarcodeScannerField } from "./barcode-scanner-field";

export const dynamic = "force-dynamic";

const partStatusLabels: Record<RoPartStatus, string> = {
  PENDING_MATCH: "Pending Match",
  PENDING_STOCK_ALLOCATION: "Pending Stock Allocation",
  ALLOCATED: "Allocated",
  NEEDS_ORDERING: "Needs Ordering",
  ORDERED: "Ordered",
  ARRIVED: "Arrived"
};

function statusBadgeClass(status: RoPartStatus) {
  if (status === RoPartStatus.NEEDS_ORDERING) {
    return "danger";
  }

  if (status === RoPartStatus.ALLOCATED || status === RoPartStatus.ARRIVED) {
    return "success";
  }

export default function TechQueuePage() {
import { RepairOrderStatus, RoPartStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { markPartPhysicallyUsed, recordTechnicianPartUse } from "./actions";
import { BarcodeScannerField } from "./barcode-scanner-field";

export const dynamic = "force-dynamic";

const partStatusLabels: Record<RoPartStatus, string> = {
  PENDING_MATCH: "Pending Match",
  PENDING_STOCK_ALLOCATION: "Pending Stock Allocation",
  ALLOCATED: "Allocated",
  NEEDS_ORDERING: "Needs Ordering",
  ORDERED: "Ordered",
  ARRIVED: "Arrived"
};

function statusBadgeClass(status: RoPartStatus) {
  if (status === RoPartStatus.NEEDS_ORDERING) {
    return "danger";
  }

  if (status === RoPartStatus.ALLOCATED || status === RoPartStatus.ARRIVED) {
    return "success";
  }

  return "warning";
}

export default async function TechQueuePage() {
  const [activeRepairOrders, recentUsedParts, inventorySuggestions] = await Promise.all([
    prisma.repairOrder.findMany({
      include: {
        parts: {
          orderBy: [{ createdAt: "desc" }],
          take: 5
        }
      },
      orderBy: [{ updatedAt: "desc" }, { roNumber: "asc" }],
      where: {
        status: RepairOrderStatus.ACTIVE
      }
    }),
    prisma.roPart.findMany({
      include: {
        repairOrder: true
      },
      orderBy: [{ createdAt: "desc" }],
      take: 20,
      where: {
        isPhysicallyUsed: true
      }
    }),
    prisma.inventory.findMany({
      orderBy: [{ updatedAt: "desc" }, { partNumber: "asc" }],
      select: {
        description: true,
        partNumber: true,
        quantityOnHand: true
      },
      take: 100
    })
  ]);

  return (
    <div className="page-stack">
      <section className="hero">
        <div>
          <p className="eyebrow">Technician mobile workflow</p>
          <h2>Scan a part, pick an RO, and record usage from the floor.</h2>
          <p>
            This page is designed as the mobile landing screen for technicians. It keeps financial
            metrics out of view while focusing on barcode scanning and assigned vehicle work.
            This page is designed as the mobile landing screen for technicians. It records physical
            part usage against active repair orders without exposing financial leakage totals.
          </p>
        </div>
      </section>

      <section className="content-grid">
        <article className="mobile-preview">
          <div className="mobile-screen">
            <h3>Part scanner</h3>
            <div className="scan-box">Camera barcode scanner placeholder</div>
            <div className="button-row" style={{ marginTop: "1rem" }}>
              <button className="button" type="button">
                Tap to Scan
              </button>
              <button className="button secondary" type="button">
                Manual Entry
              </button>
            </div>
            <h3>Record part use</h3>
            <form action={recordTechnicianPartUse} className="mobile-form">
              <div className="field">
                <label htmlFor="roId">Active repair order</label>
                <select id="roId" name="roId" required>
                  {activeRepairOrders.length === 0 ? (
                    <option value="">No active repair orders</option>
                  ) : null}
                  {activeRepairOrders.map((order) => (
                    <option key={order.id} value={order.id}>
                      {order.roNumber} - {order.vehicleYearMakeModel ?? order.vin}
                    </option>
                  ))}
                </select>
              </div>
              <BarcodeScannerField suggestions={inventorySuggestions} />
              <div className="field">
                <label htmlFor="description">Description override</label>
                <input id="description" name="description" placeholder="Optional if part is in inventory" />
              </div>
              <div className="field">
                <label htmlFor="quantityRequested">Quantity used</label>
                <input defaultValue="1" id="quantityRequested" min="1" name="quantityRequested" type="number" />
              </div>
              <label className="checkbox-field" htmlFor="isInEms">
                <input id="isInEms" name="isInEms" type="checkbox" />
                Already listed on EMS estimate
              </label>
              <button className="button" disabled={activeRepairOrders.length === 0} type="submit">
                Record Used Part
              </button>
              <button className="button secondary" type="button">
                Manual Entry
              </button>
            </div>
            <h3>Record part use</h3>
            <form action={recordTechnicianPartUse} className="mobile-form">
              <div className="field">
                <label htmlFor="roId">Active repair order</label>
                <select id="roId" name="roId" required>
                  {activeRepairOrders.length === 0 ? (
                    <option value="">No active repair orders</option>
                  ) : null}
                  {activeRepairOrders.map((order) => (
                    <option key={order.id} value={order.id}>
                      {order.roNumber} - {order.vehicleYearMakeModel ?? order.vin}
                    </option>
                  ))}
                </select>
              </div>
              <BarcodeScannerField suggestions={inventorySuggestions} />
              <div className="field">
                <label htmlFor="description">Description override</label>
                <input id="description" name="description" placeholder="Optional if part is in inventory" />
              </div>
              <div className="field">
                <label htmlFor="quantityRequested">Quantity used</label>
                <input defaultValue="1" id="quantityRequested" min="1" name="quantityRequested" type="number" />
              </div>
              <label className="checkbox-field" htmlFor="isInEms">
                <input id="isInEms" name="isInEms" type="checkbox" />
                Already listed on EMS estimate
              </label>
              <button className="button" disabled={activeRepairOrders.length === 0} type="submit">
                Record Used Part
              </button>
            </form>
          </div>
        </article>

        <article className="card">
          <h3>Assigned queue</h3>
          <p className="section-copy">
            The future live version will pull active assignments and RO choices from PostgreSQL.
          <h3>Active repair order queue</h3>
          <p className="section-copy">
            The future live version will pull active assignments and RO choices from PostgreSQL.
          <h3>Active repair order queue</h3>
          <p className="section-copy">
            These active jobs are available for technician part usage. Financial metrics remain on
            manager screens.
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>RO</th>
                  <th>Vehicle</th>
                  <th>Task</th>
                </tr>
              </thead>
              <tbody>
                {queueItems.map((item) => (
                  <tr key={item.ro}>
                    <td>{item.ro}</td>
                    <td>{item.vehicle}</td>
                    <td>{item.task}</td>
                  <th>VIN</th>
                  <th>Recent parts</th>
                </tr>
              </thead>
              <tbody>
                {queueItems.map((item) => (
                  <tr key={item.ro}>
                    <td>{item.ro}</td>
                    <td>{item.vehicle}</td>
                    <td>{item.task}</td>
                  <th>VIN</th>
                  <th>Recent parts</th>
                </tr>
              </thead>
              <tbody>
                {activeRepairOrders.length === 0 ? (
                  <tr>
                    <td colSpan={4}>No active repair orders are ready for technician entry.</td>
                  </tr>
                ) : null}
                {activeRepairOrders.map((order) => (
                  <tr key={order.id}>
                    <td>{order.roNumber}</td>
                    <td>{order.vehicleYearMakeModel ?? "Vehicle not set"}</td>
                    <td>{order.vin}</td>
                    <td>
                      {order.parts.length > 0
                        ? order.parts.map((part) => part.partNumber).join(", ")
                        : "No parts yet"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </section>

      <section className="card">
        <h3>Recent physical part usage</h3>
        <p className="section-copy">
          This list confirms parts technicians have marked physically used. Managers can approve
          stock allocation or ordering from the repair order screen.
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>RO</th>
                <th>Part</th>
                <th>Description</th>
                <th>Qty</th>
                <th>EMS</th>
                <th>Status</th>
                <th>Added By</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {recentUsedParts.length === 0 ? (
                <tr>
                  <td colSpan={8}>No physical part usage has been recorded yet.</td>
                </tr>
              ) : null}
              {recentUsedParts.map((part) => (
                <tr key={part.id}>
                  <td>{part.repairOrder.roNumber}</td>
                  <td>{part.partNumber}</td>
                  <td>{part.description ?? "No description"}</td>
                  <td>{part.quantityRequested}</td>
                  <td>
                    <span className={`badge ${part.isInEms ? "success" : "warning"}`}>
                      {part.isInEms ? "On EMS" : "Not EMS"}
                    </span>
                  </td>
                  <td>
                    <span className={`badge ${statusBadgeClass(part.status)}`}>
                      {partStatusLabels[part.status]}
                    </span>
                  </td>
                  <td>{part.addedByUser}</td>
                  <td>
                    <form action={markPartPhysicallyUsed}>
                      <input name="id" type="hidden" value={part.id} />
                      <input name="addedByUser" type="hidden" value={part.addedByUser} />
                      <button className="button secondary" type="submit">
                        Mark Used
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
