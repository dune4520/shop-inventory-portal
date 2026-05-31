import { NotificationType, UserRole } from "@prisma/client";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { formatDateTime } from "@/lib/formatDate";
import { prisma } from "@/lib/prisma";
import { markMyNotificationsRead, markNotificationRead } from "./actions";

export const dynamic = "force-dynamic";

type NotificationSearchParams = Promise<{
  unreadOnly?: string;
}>;

const typeLabels: Record<NotificationType, string> = {
  ALERT: "Alert",
  INFO: "Info",
  SUCCESS: "Success",
  WARNING: "Warning"
};

function badgeClass(type: NotificationType) {
  if (type === NotificationType.ALERT) {
    return "danger";
  }

  if (type === NotificationType.SUCCESS) {
    return "success";
  }

  if (type === NotificationType.WARNING) {
    return "warning";
  }

  return "";
}

function asUserRole(role: string | undefined) {
  return Object.values(UserRole).includes(role as UserRole) ? (role as UserRole) : null;
}

export default async function NotificationsPage({
  searchParams
}: {
  searchParams: NotificationSearchParams;
}) {
  const params = await searchParams;
  const session = await getServerSession(authOptions);
  const role = asUserRole(session?.user?.role);
  const email = session?.user?.email ?? null;
  const unreadOnly = params.unreadOnly === "1";
  const where = {
    ...(unreadOnly ? { readAt: null } : {}),
    OR: [
      ...(role ? [{ targetRole: role }] : []),
      ...(email ? [{ recipientEmail: email }] : [])
    ]
  };
  const [notifications, unreadCount, totalCount] = await Promise.all([
    prisma.notification.findMany({
      orderBy: [{ readAt: "asc" }, { createdAt: "desc" }],
      take: 100,
      where
    }),
    prisma.notification.count({
      where: {
        readAt: null,
        OR: where.OR
      }
    }),
    prisma.notification.count({
      where: {
        OR: where.OR
      }
    })
  ]);

  return (
    <div className="page-stack">
      <section className="hero">
        <div>
          <p className="eyebrow">Notification center</p>
          <h2>Track system alerts and workflow updates.</h2>
          <p>
            Notifications are targeted by role or user email. Production, ordering, delay, and
            arrival events now create alerts here for the right shop roles.
          </p>
        </div>
        <div className="button-row">
          <form action={markMyNotificationsRead}>
            <button className="button" type="submit">
              Mark All Read
            </button>
          </form>
          <Link className="button secondary" href="/notifications?unreadOnly=1">
            Unread Only
          </Link>
          <Link className="button secondary" href="/notifications">
            Show All
          </Link>
        </div>
      </section>

      <section className="metric-grid" aria-label="Notification metrics">
        <article className="card alert-card">
          <p className="metric-label">Unread</p>
          <p className="metric-value">{unreadCount}</p>
          <p className="metric-note">Notifications needing attention.</p>
        </article>
        <article className="card">
          <p className="metric-label">Total</p>
          <p className="metric-value">{totalCount}</p>
          <p className="metric-note">Notifications for your role/account.</p>
        </article>
        <article className="card">
          <p className="metric-label">Role</p>
          <p className="metric-value">{role ?? "None"}</p>
          <p className="metric-note">Current signed-in notification role.</p>
        </article>
        <article className="card">
          <p className="metric-label">View</p>
          <p className="metric-value">{unreadOnly ? "Unread" : "All"}</p>
          <p className="metric-note">Current notification filter.</p>
        </article>
      </section>

      <section className="card">
        <h3>Notifications</h3>
        <div className="notification-list">
          {notifications.length === 0 ? (
            <p className="section-copy">No notifications match this view.</p>
          ) : null}
          {notifications.map((notification) => (
            <article
              className={`notification-card ${notification.readAt ? "read" : "unread"}`}
              key={notification.id}
            >
              <div>
                <div className="button-row">
                  <span className={`badge ${badgeClass(notification.type)}`}>
                    {typeLabels[notification.type]}
                  </span>
                  <span className={`badge ${notification.readAt ? "success" : "warning"}`}>
                    {notification.readAt ? "Read" : "Unread"}
                  </span>
                </div>
                <h3>{notification.title}</h3>
                <p className="section-copy">{notification.message}</p>
                <p className="metric-note">
                  {formatDateTime(notification.createdAt)} / Target{" "}
                  {notification.targetRole ?? notification.recipientEmail ?? "unknown"}
                </p>
              </div>
              <div className="button-row">
                {notification.actionUrl ? (
                  <Link className="button secondary" href={notification.actionUrl}>
                    Open
                  </Link>
                ) : null}
                {!notification.readAt ? (
                  <form action={markNotificationRead}>
                    <input name="id" type="hidden" value={notification.id} />
                    <button className="button" type="submit">
                      Mark Read
                    </button>
                  </form>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
