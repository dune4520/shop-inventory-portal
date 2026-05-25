import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const metrics = [
  {
    label: "Unsubmitted Supplements",
    value: "$1,428.50",
    note: "RO parts physically used but missing from the latest estimate.",
    className: "card alert-card"
  },
  {
    label: "Open Repair Orders",
    value: "12",
    note: "Active vehicles flowing through production.",
    className: "card"
  },
  {
    label: "Parts Need Ordering",
    value: "38",
    note: "Pending parts manager action or vendor confirmation.",
    className: "card"
  },
  {
    label: "Low Stock Items",
    value: "17",
    note: "Inventory records at or below reorder point.",
    className: "card"
  }
];

const pendingAllocations = [
  {
    ro: "RO-10482",
    vehicle: "2024 Tesla Model Y",
    part: "EV-CLIP-001",
    status: "Pending Stock Allocation",
    leakage: "$57.00"
  },
  {
    ro: "RO-10491",
    vehicle: "2023 Rivian R1T",
    part: "RIV-BRKT-778",
    status: "Needs Ordering",
    leakage: "$326.40"
  },
  {
    ro: "RO-10503",
    vehicle: "2022 Lucid Air",
    part: "LC-WRN-440",
    status: "Awaiting Estimate Alignment",
    leakage: "$145.25"
  }
];

export default function DashboardPage() {
export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  const signedInUser = session?.user;

  return (
    <div className="page-stack">
      <section className="hero">
        <div>
          <p className="eyebrow">Production manager command center</p>
          <h2>Track inventory, repair orders, and profit leakage in one place.</h2>
          <p>
            This starter app connects the database foundation to the first operating screens:
            The database foundation, owner login, and first operating screens are now connected:
            inventory lookup, RO allocation, technician scanning flow, and supplement leakage
            visibility.
          </p>
        </div>
        <div className="button-row">
          <Link className="button" href="/inventory">
            Review Inventory
          </Link>
          <Link className="button secondary" href="/repair-orders">
            Open RO Queue
          </Link>
          <Link className="button secondary" href="/leakage">
            Track Leakage
          </Link>
        </div>
      </section>

      <section className="metric-grid" aria-label="Shop metrics">
        {metrics.map((metric) => (
          <article className={metric.className} key={metric.label}>
            <p className="metric-label">{metric.label}</p>
            <p className="metric-value">{metric.value}</p>
            <p className="metric-note">{metric.note}</p>
          </article>
        ))}
      </section>

      <section className="content-grid">
        <article className="card">
          <h3>Pending allocation queue</h3>
          <p className="section-copy">
            These rows mirror the workflow in the database: imported EMS line items are matched
            against stock, then approved by production or moved to ordering.
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>RO</th>
                  <th>Vehicle</th>
                  <th>Part</th>
                  <th>Status</th>
                  <th>Leakage</th>
                </tr>
              </thead>
              <tbody>
                {pendingAllocations.map((item) => (
                  <tr key={`${item.ro}-${item.part}`}>
                    <td>{item.ro}</td>
                    <td>{item.vehicle}</td>
                    <td>{item.part}</td>
                    <td>
                      <span className="badge warning">{item.status}</span>
                    </td>
                    <td>
                      <span className="badge danger">{item.leakage}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <aside className="card">
          <h3>Next build steps</h3>
          <p className="section-copy">
            Replace this starter data with Prisma queries once PostgreSQL is available locally.
            The schema already includes users, inventory, repair orders, line-item parts, and
            leakage logs.
          </p>
          <div className="button-row">
            <Link className="button secondary" href="/login">
              View Login Shell
          <h3>System status</h3>
          <p className="section-copy">
            Authentication is active. The next setup work is enforcing role-based access on each
            dashboard and replacing this starter display data with live Prisma queries from your
            PostgreSQL inventory and repair-order tables.
          </p>
          {signedInUser ? (
            <p className="metric-note">
              Signed in as <strong>{signedInUser.email}</strong> with role{" "}
              <span className="badge success">{signedInUser.role}</span>.
            </p>
          ) : (
            <p className="metric-note">Sign in to confirm your account and role.</p>
          )}
          <div className="button-row">
            <Link className="button secondary" href="/login">
              View Login Shell
          <h3>System status</h3>
          <p className="section-copy">
            Authentication is active. The next setup work is enforcing role-based access on each
            dashboard and replacing this starter display data with live Prisma queries from your
            PostgreSQL inventory and repair-order tables.
          </p>
          {signedInUser ? (
            <p className="metric-note">
              Signed in as <strong>{signedInUser.email}</strong> with role{" "}
              <span className="badge success">{signedInUser.role}</span>.
            </p>
          ) : (
            <p className="metric-note">Sign in to confirm your account and role.</p>
          )}
          <div className="button-row">
            <Link className="button secondary" href="/account">
              View Account
            </Link>
            <Link className="button secondary" href="/mobile/tech-queue">
              Mobile Scanner
            </Link>
          </div>
        </aside>
      </section>
    </div>
  );
}
