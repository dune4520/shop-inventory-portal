import Link from "next/link";

export default function UnauthorizedPage() {
  return (
    <div className="page-stack">
      <section className="card">
        <p className="eyebrow">Access restricted</p>
        <h2>Your role cannot open that page.</h2>
        <p className="section-copy">
          This system now checks your signed-in role before opening protected shop pages. If you
          need access, ask the owner to update your account role.
        </p>
        <div className="button-row">
          <Link className="button" href="/account">
            View My Account
          </Link>
          <Link className="button secondary" href="/">
            Back to Dashboard
          </Link>
        </div>
      </section>
    </div>
  );
}
