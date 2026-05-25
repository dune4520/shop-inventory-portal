import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { SignOutButton } from "./sign-out-button";

export default async function AccountPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  return (
    <div className="page-stack">
      <section className="hero">
        <div>
          <p className="eyebrow">Signed in</p>
          <h2>Welcome to the inventory system.</h2>
          <p>
            Your login is active. Role-based screens can now use this session to control access
            for owners, managers, estimators, parts staff, and technicians.
          </p>
        </div>
      </section>

      <section className="content-grid">
        <article className="card">
          <h3>Current user</h3>
          <div className="table-wrap">
            <table>
              <tbody>
                <tr>
                  <th>Email</th>
                  <td>{session.user.email}</td>
                </tr>
                <tr>
                  <th>Name</th>
                  <td>{session.user.name ?? "Not set"}</td>
                </tr>
                <tr>
                  <th>Role</th>
                  <td>
                    <span className="badge success">{session.user.role}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </article>

        <aside className="card">
          <h3>Session controls</h3>
          <p className="section-copy">
            Use this page to confirm the database login is working before adding stricter route
            permissions to each dashboard.
          </p>
          <SignOutButton />
        </aside>
      </section>
    </div>
  );
}
