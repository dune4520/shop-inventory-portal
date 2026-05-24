const inventoryRows = [
  {
    partNumber: "EV-CLIP-001",
    description: "EV bumper retaining clip",
    manufacturer: "Generic",
    bin: "A1",
    onHand: 25,
    reorderPoint: 10,
    price: "$4.75"
  },
  {
    partNumber: "TES-SEAL-122",
    description: "Structural adhesive cartridge",
    manufacturer: "Tesla",
    bin: "C4",
    onHand: 6,
    reorderPoint: 8,
    price: "$86.20"
  },
  {
    partNumber: "RIV-BRKT-778",
    description: "Front reinforcement bracket",
    manufacturer: "Rivian",
    bin: "B2",
    onHand: 0,
    reorderPoint: 2,
    price: "$326.40"
  }
];

export default function InventoryPage() {
  return (
    <div className="page-stack">
      <section className="hero">
        <div>
          <p className="eyebrow">Inventory database</p>
          <h2>Search and maintain the shop parts catalog.</h2>
          <p>
            The inventory table is ready for large part catalogs with indexed part numbers,
            VIN prefixes, pricing, stock counts, and shelf/bin locations.
          </p>
        </div>
      </section>

      <section className="card">
        <h3>Starter inventory records</h3>
        <p className="section-copy">
          This page is currently wired with starter display data. The next step is replacing these
          rows with Prisma reads from the PostgreSQL inventory table.
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Part Number</th>
                <th>Description</th>
                <th>Manufacturer</th>
                <th>Bin</th>
                <th>On Hand</th>
                <th>Reorder</th>
                <th>CCC List</th>
              </tr>
            </thead>
            <tbody>
              {inventoryRows.map((item) => {
                const isLow = item.onHand <= item.reorderPoint;

                return (
                  <tr key={item.partNumber}>
                    <td>{item.partNumber}</td>
                    <td>{item.description}</td>
                    <td>{item.manufacturer}</td>
                    <td>{item.bin}</td>
                    <td>
                      <span className={`badge ${isLow ? "danger" : "success"}`}>
                        {item.onHand}
                      </span>
                    </td>
                    <td>{item.reorderPoint}</td>
                    <td>{item.price}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
