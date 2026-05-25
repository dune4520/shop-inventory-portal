import Link from "next/link";

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <h1 className="text-3xl font-bold tracking-tight text-gray-900">
              Production Manager Dashboard
            </h1>
            <Link href="/" className="text-sm text-blue-600 hover:underline">
              &larr; Back to Home
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="rounded-lg border-2 border-red-300 bg-red-50 p-6">
            <h2 className="text-lg font-semibold text-red-800">
              Leakage Alert: Unsubmitted Supplements
            </h2>
            <p className="mt-2 text-4xl font-bold text-red-600">$0.00</p>
            <p className="mt-1 text-sm text-red-500">
              Uncaptured revenue from parts used but not on CCC ONE estimate
            </p>
          </div>
          <div className="rounded-lg border-2 border-green-300 bg-green-50 p-6">
            <h2 className="text-lg font-semibold text-green-800">
              Recovered Leakage This Month
            </h2>
            <p className="mt-2 text-4xl font-bold text-green-600">$0.00</p>
            <p className="mt-1 text-sm text-green-500">
              Successfully recovered from insurance supplements
            </p>
          </div>
        </div>
        <div className="mt-8">
          <h2 className="text-xl font-semibold text-gray-900">
            Active Repair Orders
          </h2>
          <p className="mt-4 text-gray-500">
            No active repair orders. Import a CCC ONE EMS file to get started.
          </p>
        </div>
      </main>
    </div>
  );
}
