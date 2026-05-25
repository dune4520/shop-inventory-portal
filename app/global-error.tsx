"use client";

export default function GlobalError({
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          alignItems: "center",
          background: "#f4f7fb",
          color: "#172033",
          display: "flex",
          fontFamily: "Arial, Helvetica, sans-serif",
          justifyContent: "center",
          minHeight: "100vh",
          padding: "2rem",
          textAlign: "center"
        }}
      >
        <main
          style={{
            background: "#ffffff",
            border: "1px solid #d8e0eb",
            borderRadius: "1.25rem",
            boxShadow: "0 16px 45px rgba(23, 32, 51, 0.08)",
            maxWidth: "34rem",
            padding: "2rem"
          }}
        >
          <p
            style={{
              color: "#db2d2d",
              fontSize: "0.78rem",
              fontWeight: 800,
              letterSpacing: "0.08em",
              marginTop: 0,
              textTransform: "uppercase"
            }}
          >
            System error
          </p>
          <h1>Something went wrong.</h1>
          <p style={{ color: "#637083", lineHeight: 1.6 }}>
            Restart the inventory server, then try opening the dashboard again.
          </p>
          <button
            onClick={() => reset()}
            style={{
              background: "#174ea6",
              border: 0,
              borderRadius: "999px",
              color: "#ffffff",
              cursor: "pointer",
              fontWeight: 800,
              padding: "0.8rem 1.1rem"
            }}
            type="button"
          >
            Try Again
          </button>
        </main>
      </body>
    </html>
  );
}
