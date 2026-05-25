import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">
            Body Shop Inventory Portal
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            EV Collision &amp; Repair Management System
          </p>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <Link
            href="/dashboard"
            className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm transition hover:shadow-md"
          >
            <h2 className="text-lg font-semibold text-gray-900">
              Production Dashboard
            </h2>
            <p className="mt-2 text-sm text-gray-600">
              Leaked profit metrics, pending allocations, and repair order
              overview.
            </p>
          </Link>
          <Link
            href="/inventory"
            className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm transition hover:shadow-md"
          >
            <h2 className="text-lg font-semibold text-gray-900">
              Inventory
            </h2>
            <p className="mt-2 text-sm text-gray-600">
              Browse and manage 500,000+ part SKUs with real-time stock levels.
            </p>
          </Link>
          <Link
            href="/api/health"
            className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm transition hover:shadow-md"
          >
            <h2 className="text-lg font-semibold text-gray-900">
              System Health
            </h2>
            <p className="mt-2 text-sm text-gray-600">
              Check database connectivity and application status.
            </p>
          </Link>
        </div>
      </main>
    </div>
  );
}
