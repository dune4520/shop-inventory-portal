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
            Sign in with one of the seeded shop accounts. Passwords are checked against the hashed
            values stored in PostgreSQL.
            The database now stores hashed passwords and roles. This screen is the visual shell for
            the NextAuth credentials flow that can be wired in next.
            Sign in with one of the seeded shop accounts. Passwords are checked against the
            hashed values stored in PostgreSQL.
          </p>
        </div>
      </section>

      <section className="content-grid">
        <form className="card form">
          <h3>Sign in</h3>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" name="email" placeholder="owner@yourshop.com" type="email" />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" name="password" placeholder="Password" type="password" />
          </div>
          <button className="button" type="button">
            Continue
          </button>
        </form>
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
