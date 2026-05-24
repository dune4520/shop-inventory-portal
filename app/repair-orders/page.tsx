const repairOrders = [
  {
    roNumber: "RO-10482",
    customer: "A. Martinez",
    vehicle: "2024 Tesla Model Y",
    vin: "7SAYGDEE0PA123456",
    status: "Active",
    leakage: "$57.00"
  },
  {
    roNumber: "RO-10491",
    customer: "B. Chen",
    vehicle: "2023 Rivian R1T",
    vin: "7FCTGAAL1PN123456",
    status: "Awaiting Estimate Alignment",
    leakage: "$326.40"
  },
  {
    roNumber: "RO-10503",
    customer: "C. Patel",
    vehicle: "2022 Lucid Air",
    vin: "50EA1GBA7NA123456",
    status: "Active",
    leakage: "$145.25"
  }
];

export default function RepairOrdersPage() {
  return (
    <div className="page-stack">
      <section className="hero">
        <div>
          <p className="eyebrow">Repair order audit queue</p>
          <h2>Match every part used against the latest estimate.</h2>
          <p>
            Repair orders connect CCC ONE EMS imports, physical stock allocation, procurement
            tracking, and the final leakage reconciliation gate.
          </p>
        </div>
      </section>

      <section className="card">
        <h3>Open repair orders</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>RO Number</th>
                <th>Customer</th>
                <th>Vehicle</th>
                <th>VIN</th>
                <th>Status</th>
                <th>Leakage</th>
              </tr>
            </thead>
            <tbody>
              {repairOrders.map((order) => (
                <tr key={order.roNumber}>
                  <td>{order.roNumber}</td>
                  <td>{order.customer}</td>
                  <td>{order.vehicle}</td>
                  <td>{order.vin}</td>
                  <td>
                    <span
                      className={`badge ${
                        order.status === "Awaiting Estimate Alignment" ? "danger" : "success"
                      }`}
                    >
                      {order.status}
                    </span>
                  </td>
                  <td>
                    <span className="badge danger">{order.leakage}</span>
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
