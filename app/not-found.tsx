import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page-stack">
      <section className="card">
        <p className="eyebrow">Page not found</p>
        <h2>We could not find that inventory page.</h2>
        <p className="section-copy">
          Return to the dashboard to continue working with inventory, repair orders, and the
          technician queue.
        </p>
        <Link className="button" href="/">
          Back to Dashboard
        </Link>
      </section>
    </div>
  );
}
