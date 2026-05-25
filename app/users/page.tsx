import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createShopUser, updateShopUser } from "./actions";

export const dynamic = "force-dynamic";

type UsersSearchParams = Promise<{
  error?: string;
  success?: string;
  user?: string;
}>;

const roleLabels: Record<UserRole, string> = {
  ESTIMATOR: "Estimator",
  OWNER: "Owner",
  PARTS_MANAGER: "Parts Manager",
  PRODUCTION_MANAGER: "Production Manager",
  TECHNICIAN: "Technician"
};

const managerRoles: UserRole[] = [
  UserRole.PRODUCTION_MANAGER,
  UserRole.PARTS_MANAGER,
  UserRole.ESTIMATOR
];

function message(params: Awaited<UsersSearchParams>) {
  if (params.success === "created") {
    return `User ${params.user ?? ""} was created or updated.`;
  }

  if (params.success === "updated") {
    return "User was updated.";
  }

  if (params.error === "missing-user-fields") {
    return "Email and password are required when creating a user.";
  }

  if (params.error === "missing-user") {
    return "No user was selected for update.";
  }

  return null;
}

export default async function UsersPage({
  searchParams
}: {
  searchParams: UsersSearchParams;
}) {
  const params = await searchParams;
  const users = await prisma.user.findMany({
    orderBy: [{ role: "asc" }, { email: "asc" }]
  });
  const activeUsers = users.filter((user) => user.isActive).length;
  const messageText = message(params);
  const isError = Boolean(params.error);

  return (
    <div className="page-stack">
      <section className="hero">
        <div>
          <p className="eyebrow">User management</p>
          <h2>Create staff logins and assign shop roles.</h2>
          <p>
            Owners can add multiple production managers, estimators, technicians, parts managers,
            and additional owners. Roles control which modules each user can access.
          </p>
        </div>
      </section>

      {messageText ? (
        <section className={`card ${isError ? "alert-card" : "success-card"}`}>
          <h3>{isError ? "User issue" : "User saved"}</h3>
          <p className="section-copy">{messageText}</p>
        </section>
      ) : null}

      <section className="metric-grid" aria-label="User metrics">
        <article className="card">
          <p className="metric-label">Total Users</p>
          <p className="metric-value">{users.length}</p>
          <p className="metric-note">All configured staff logins.</p>
        </article>
        <article className="card">
          <p className="metric-label">Active Users</p>
          <p className="metric-value">{activeUsers}</p>
          <p className="metric-note">Users allowed to sign in.</p>
        </article>
        <article className="card">
          <p className="metric-label">Technicians</p>
          <p className="metric-value">{users.filter((user) => user.role === UserRole.TECHNICIAN).length}</p>
          <p className="metric-note">Mobile workflow users.</p>
        </article>
        <article className="card">
          <p className="metric-label">Managers</p>
          <p className="metric-value">
            {
              users.filter((user) => managerRoles.includes(user.role)).length
            }
          </p>
          <p className="metric-note">Production, parts, and estimator roles.</p>
        </article>
      </section>

      <section className="card">
        <h3>Add staff user</h3>
        <form action={createShopUser} className="inventory-form-grid">
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" name="email" required type="email" />
          </div>
          <div className="field">
            <label htmlFor="name">Name</label>
            <input id="name" name="name" />
          </div>
          <div className="field">
            <label htmlFor="role">Role</label>
            <select defaultValue={UserRole.TECHNICIAN} id="role" name="role">
              {Object.values(UserRole).map((role) => (
                <option key={role} value={role}>
                  {roleLabels[role]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="password">Temporary password</label>
            <input id="password" name="password" required type="password" />
          </div>
          <div className="form-actions">
            <button className="button" type="submit">
              Create User
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <h3>Existing users</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Email</th>
                <th>Name</th>
                <th>Role</th>
                <th>Active</th>
                <th>Reset Password</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>{user.email}</td>
                  <td colSpan={5}>
                    <form action={updateShopUser} className="user-row-form">
                      <input name="id" type="hidden" value={user.id} />
                      <input defaultValue={user.name ?? ""} name="name" placeholder="Name" />
                      <select defaultValue={user.role} name="role">
                        {Object.values(UserRole).map((role) => (
                          <option key={role} value={role}>
                            {roleLabels[role]}
                          </option>
                        ))}
                      </select>
                      <label className="checkbox-field">
                        <input defaultChecked={user.isActive} name="isActive" type="checkbox" />
                        Active
                      </label>
                      <input name="password" placeholder="Leave blank to keep password" type="password" />
                      <button className="button secondary" type="submit">
                        Save User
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
