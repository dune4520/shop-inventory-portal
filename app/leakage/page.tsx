import type { Prisma } from "@prisma/client";
import Link from "next/link";
import { formatDate } from "@/lib/formatDate";
import { prisma } from "@/lib/prisma";
import { recordLeakageRecovery } from "./actions";

export const dynamic = "force-dynamic";

type LeakageSearchParams = Promise<{
  q?: string;
  activeOnly?: string;
}>;

type RepairOrderLeakage = Prisma.RepairOrderGetPayload<{
  include: {
    leakageLogs: {
      orderBy: [{ loggedAt: "desc" }];
    };
    parts: {
      orderBy: [{ createdAt: "desc" }];
    };
  };
}>;

const currencyFormatter = new Intl.NumberFormat("en-US", {
  currency: "USD",
  style: "currency"
});

function getString(value: string | undefined) {
  return value?.trim() ?? "";
}

function formatCurrency(value: number | Prisma.Decimal) {
  return currencyFormatter.format(Number(value));
}

function moneyInputValue(value: number) {
  return value.toFixed(2);
}

function calculatePartLeakage(part: RepairOrderLeakage["parts"][number]) {
  return part.isPhysicallyUsed && !part.isInEms
    ? part.quantityRequested * Number(part.cccListPrice)
    : 0;
}

function calculateCurrentLeakage(parts: RepairOrderLeakage["parts"]) {
  return parts.reduce((total, part) => total + calculatePartLeakage(part), 0);
}

function calculateRecovered(logs: RepairOrderLeakage["leakageLogs"]) {
  return logs.reduce((total, log) => total + Number(log.recoveredAmount), 0);
}

function buildWhere(q: string): Prisma.RepairOrderWhereInput {
  if (!q) {
    return {};
  }

  return {
    OR: [
      { roNumber: { contains: q, mode: "insensitive" } },
      { customerName: { contains: q, mode: "insensitive" } },
      { vin: { contains: q, mode: "insensitive" } },
      { vehicleYearMakeModel: { contains: q, mode: "insensitive" } },
      { parts: { some: { partNumber: { contains: q, mode: "insensitive" } } } },
      { parts: { some: { description: { contains: q, mode: "insensitive" } } } }
    ]
  };
}

export default async function LeakagePage({
  searchParams
}: {
  searchParams: LeakageSearchParams;
}) {
  const params = await searchParams;
  const q = getString(params.q);
  const activeOnly = params.activeOnly !== "0";

  const repairOrders = await prisma.repairOrder.findMany({
    include: {
      leakageLogs: {
        orderBy: [{ loggedAt: "desc" }]
      },
      parts: {
        orderBy: [{ createdAt: "desc" }]
      }
    },
    orderBy: [{ updatedAt: "desc" }, { roNumber: "asc" }],
    take: 100,
    where: buildWhere(q)
  });

  const leakageRows = repairOrders
    .map((order) => {
      const currentLeakage = calculateCurrentLeakage(order.parts);
      const recovered = calculateRecovered(order.leakageLogs);
      const outstanding = Math.max(currentLeakage - recovered, 0);
      const leakingParts = order.parts.filter((part) => calculatePartLeakage(part) > 0);

      return {
        currentLeakage,
        leakingParts,
        order,
        outstanding,
        recovered
      };
    })
    .filter((row) => (activeOnly ? row.currentLeakage > 0 || row.recovered > 0 : true));

  const currentLeakageTotal = leakageRows.reduce((total, row) => total + row.currentLeakage, 0);
  const recoveredTotal = leakageRows.reduce((total, row) => total + row.recovered, 0);
  const outstandingTotal = leakageRows.reduce((total, row) => total + row.outstanding, 0);
  const leakingPartCount = leakageRows.reduce((total, row) => total + row.leakingParts.length, 0);

  return (
    <div className="page-stack">
      <section className="hero">
        <div>
          <p className="eyebrow">Leakage tracking</p>
          <h2>Recover parts and materials missing from the estimate.</h2>
          <p>
            Leakage is calculated from RO parts marked physically used but not present in the EMS
            estimate. Log recovered dollars as supplements are submitted and approved.
          </p>
        </div>
        <div className="button-row">
          <Link className="button secondary" href="/repair-orders">
            Manage Repair Orders
          </Link>
        </div>
      </section>

      <section className="metric-grid" aria-label="Leakage metrics">
        <article className="card alert-card">
          <p className="metric-label">Current Leakage</p>
          <p className="metric-value">{formatCurrency(currentLeakageTotal)}</p>
          <p className="metric-note">Used parts currently missing from EMS.</p>
        </article>
        <article className="card">
          <p className="metric-label">Recovered</p>
          <p className="metric-value">{formatCurrency(recoveredTotal)}</p>
          <p className="metric-note">Logged supplement recovery.</p>
        </article>
        <article className="card">
          <p className="metric-label">Outstanding</p>
          <p className="metric-value">{formatCurrency(outstandingTotal)}</p>
          <p className="metric-note">Current leakage less logged recovery.</p>
        </article>
        <article className="card">
          <p className="metric-label">Leaking Parts</p>
          <p className="metric-value">{leakingPartCount}</p>
          <p className="metric-note">Physically used items absent from EMS.</p>
        </article>
      </section>

      <section className="card">
        <h3>Filter leakage</h3>
        <form className="filter-grid">
          <div className="field wide-field">
            <label htmlFor="q">RO, customer, VIN, vehicle, part</label>
            <input defaultValue={q} id="q" name="q" type="search" />
          </div>
          <label className="checkbox-field" htmlFor="activeOnly">
            <input
              defaultChecked={activeOnly}
              id="activeOnly"
              name="activeOnly"
              type="checkbox"
              value="1"
            />
            Show active/recovered leakage only
          </label>
          <div className="button-row">
            <button className="button" type="submit">
              Search
            </button>
            <Link className="button secondary" href="/leakage?activeOnly=0">
              Show All
            </Link>
          </div>
        </form>
      </section>

      <section className="card">
        <h3>Leakage by repair order</h3>
        <div className="ro-list">
          {leakageRows.length === 0 ? (
            <p className="section-copy">No leakage records match the current filters.</p>
          ) : null}
          {leakageRows.map(({ currentLeakage, leakingParts, order, outstanding, recovered }) => (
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
                  <span className={`badge ${currentLeakage > 0 ? "danger" : "success"}`}>
                    Current {formatCurrency(currentLeakage)}
                  </span>
                  <span className="badge success">Recovered {formatCurrency(recovered)}</span>
                  <span className={`badge ${outstanding > 0 ? "warning" : "success"}`}>
                    Outstanding {formatCurrency(outstanding)}
                  </span>
                </div>
              </div>

              <div className="content-grid">
                <div>
                  <h4>Missing-from-EMS parts</h4>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Part</th>
                          <th>Description</th>
                          <th>Qty</th>
                          <th>CCC List</th>
                          <th>Leakage</th>
                        </tr>
                      </thead>
                      <tbody>
                        {leakingParts.length === 0 ? (
                          <tr>
                            <td colSpan={5}>No currently leaking parts.</td>
                          </tr>
                        ) : null}
                        {leakingParts.map((part) => (
                          <tr key={part.id}>
                            <td>{part.partNumber}</td>
                            <td>{part.description ?? "No description"}</td>
                            <td>{part.quantityRequested}</td>
                            <td>{formatCurrency(part.cccListPrice)}</td>
                            <td>
                              <span className="badge danger">
                                {formatCurrency(calculatePartLeakage(part))}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <aside>
                  <h4>Log recovered supplement</h4>
                  <form action={recordLeakageRecovery} className="form">
                    <input name="roId" type="hidden" value={order.id} />
                    <input name="leakedAmount" type="hidden" value={moneyInputValue(currentLeakage)} />
                    <div className="field">
                      <label htmlFor={`recovered-${order.id}`}>Recovered amount</label>
                      <input
                        defaultValue={moneyInputValue(outstanding || currentLeakage)}
                        id={`recovered-${order.id}`}
                        min="0"
                        name="recoveredAmount"
                        step="0.01"
                        type="number"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={`notes-${order.id}`}>Notes</label>
                      <input
                        id={`notes-${order.id}`}
                        name="notes"
                        placeholder="Supplement submitted, approved, paid..."
                      />
                    </div>
                    <button className="button secondary" type="submit">
                      Record Recovery
                    </button>
                  </form>

                  <h4>Recovery history</h4>
                  {order.leakageLogs.length === 0 ? (
                    <p className="section-copy">No recovery logs yet.</p>
                  ) : null}
                  <div className="leakage-log-list">
                    {order.leakageLogs.map((log) => (
                      <div className="leakage-log-entry" key={log.id}>
                        <strong>{formatCurrency(log.recoveredAmount)}</strong>
                        <span>{formatDate(new Date(log.loggedAt))}</span>
                        {log.notes ? <p>{log.notes}</p> : null}
                      </div>
                    ))}
                  </div>
                </aside>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
