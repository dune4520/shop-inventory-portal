import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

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
