import { Suspense } from "react";
import { LoginForm } from "./login-form";

const roles = [
  "OWNER",
  "PRODUCTION_MANAGER",
  "PARTS_MANAGER",
  "ESTIMATOR",
  "TECHNICIAN"
];

export default function LoginPage() {
  return (
    <div className="page-stack">
      <section className="hero">
        <div>
          <p className="eyebrow">Role-based access</p>
          <h2>Sign in to the Body Shop Inventory Portal.</h2>
          <p>
            Use one seeded shop account below. If login fails after a database re-seed, run{" "}
            <strong>npx tsx prisma/seed.ts</strong> on the server and use the default owner
            password shown on this page.
          </p>
        </div>
      </section>

      <section className="content-grid">
        <Suspense fallback={<div className="card">Loading sign in form...</div>}>
          <LoginForm />
        </Suspense>

        <aside className="card">
          <h3>Default owner login</h3>
          <p className="section-copy">
            Email: <strong>owner@yourshop.com</strong>
            <br />
            Password: <strong>OwnerSecurePass123</strong>
          </p>
          <h3>Role coverage</h3>
          <p className="section-copy">
            Seeded accounts are created with <strong>npx tsx prisma/seed.ts</strong>. Override seed
            passwords through <code>SEED_OWNER_PASSWORD</code> and related env vars before seeding.
          </p>
          <div className="button-row">
            {roles.map((role) => (
              <span className="badge" key={role}>
                {role}
              </span>
            ))}
          </div>
        </aside>
      </section>
    </div>
  );
}
