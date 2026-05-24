const queueItems = [
  {
    ro: "RO-10482",
    task: "Scan clips and fasteners pulled for front bumper",
    vehicle: "Tesla Model Y"
  },
  {
    ro: "RO-10503",
    task: "Attach high-voltage warning labels to RO",
    vehicle: "Lucid Air"
  }
];

export default function TechQueuePage() {
  return (
    <div className="page-stack">
      <section className="hero">
        <div>
          <p className="eyebrow">Technician mobile workflow</p>
          <h2>Scan a part, pick an RO, and record usage from the floor.</h2>
          <p>
            This page is designed as the mobile landing screen for technicians. It keeps financial
            metrics out of view while focusing on barcode scanning and assigned vehicle work.
          </p>
        </div>
      </section>

      <section className="content-grid">
        <article className="mobile-preview">
          <div className="mobile-screen">
            <h3>Part scanner</h3>
            <div className="scan-box">Camera barcode scanner placeholder</div>
            <div className="button-row" style={{ marginTop: "1rem" }}>
              <button className="button" type="button">
                Tap to Scan
              </button>
              <button className="button secondary" type="button">
                Manual Entry
              </button>
            </div>
          </div>
        </article>

        <article className="card">
          <h3>Assigned queue</h3>
          <p className="section-copy">
            The future live version will pull active assignments and RO choices from PostgreSQL.
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>RO</th>
                  <th>Vehicle</th>
                  <th>Task</th>
                </tr>
              </thead>
              <tbody>
                {queueItems.map((item) => (
                  <tr key={item.ro}>
                    <td>{item.ro}</td>
                    <td>{item.vehicle}</td>
                    <td>{item.task}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </section>
    </div>
  );
}
