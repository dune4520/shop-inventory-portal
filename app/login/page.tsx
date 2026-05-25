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
          <p className="eyebrow">Role-based access shell</p>
          <h2>Prepare secure entry for managers, estimators, parts, and technicians.</h2>
          <p>
            Sign in with one of the seeded shop accounts. Passwords are checked against the
            hashed values stored in PostgreSQL.
          </p>
        </div>
      </section>

      <section className="content-grid">
        <Suspense fallback={<div className="card">Loading sign in form...</div>}>
          <LoginForm />
        </Suspense>

        <aside className="card">
          <h3>Role coverage</h3>
          <p className="section-copy">
            Seeded accounts can be generated with <strong>npm run prisma:seed</strong>. Override
            seed passwords through environment variables before running the seed command.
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
