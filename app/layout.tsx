import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Body Shop Inventory Portal",
  description: "Inventory, repair order, and leakage tracking for a body shop."
};

const navigation = [
  { href: "/", label: "Dashboard" },
  { href: "/inventory", label: "Inventory" },
  { href: "/repair-orders", label: "Repair Orders" },
  { href: "/mobile/tech-queue", label: "Tech Mobile Queue" },
  { href: "/production", label: "Production" },
  { href: "/inventory", label: "Inventory" },
  { href: "/repair-orders", label: "Repair Orders" },
  { href: "/ordering", label: "Ordering" },
  { href: "/leakage", label: "Leakage" },
  { href: "/invoicing", label: "Invoicing" },
  { href: "/ems", label: "CCC EMS" },
  { href: "/notifications", label: "Notifications" },
  { href: "/mobile/tech-queue", label: "Tech Mobile Queue" },
  { href: "/production", label: "Production" },
  { href: "/inventory", label: "Inventory" },
  { href: "/repair-orders", label: "Repair Orders" },
  { href: "/mobile/tech-queue", label: "Tech Mobile Queue" },
  { href: "/production", label: "Production" },
  { href: "/ordering", label: "Ordering" },
  { href: "/receiving", label: "Receiving" },
  { href: "/leakage", label: "Leakage" },
  { href: "/invoicing", label: "Invoicing" },
  { href: "/ems", label: "CCC EMS" },
  { href: "/notifications", label: "Notifications" },
  { href: "/users", label: "Users" },
  { href: "/account", label: "Account" },
  { href: "/login", label: "Login" }
];

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <div className="shell">
          <aside className="sidebar" aria-label="Primary navigation">
            <div className="brand">
              <span className="brand-mark">BS</span>
              <div>
                <h1>Body Shop Inventory</h1>
                <p>Parts, ROs, leakage, and role access.</p>
              </div>
            </div>
            <nav className="nav">
              {navigation.map((item) => (
                <Link href={item.href} key={item.href}>
                  {item.label}
                </Link>
              ))}
            </nav>
          </aside>
          <main className="main">{children}</main>
        </div>
      </body>
    </html>
  );
}
