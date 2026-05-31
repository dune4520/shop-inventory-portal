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
            The database foundation, owner login, and operating screens are connected: inventory
            lookup, RO allocation, technician scanning flow, vendor receiving, and supplement
            leakage visibility.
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
          <Link className="button secondary" href="/receiving">
            Vendor Receiving
          </Link>
          <Link className="button secondary" href="/leakage">
            Track Leakage
          </Link>
        </div>
      </section>

      <section className="content-grid">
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
            Authentication is active. Role-based access is enforced on each dashboard and API
            route. Use the navigation menu to reach inventory, ordering, receiving, production,
            invoicing, and user management modules.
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
