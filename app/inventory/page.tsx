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
import type { Prisma } from "@prisma/client";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { enrichInventoryItem, saveInventoryItem, updateInventoryItem } from "./actions";

export const dynamic = "force-dynamic";

type InventorySearchParams = Promise<{
  q?: string;
  manufacturer?: string;
  vinPrefix?: string;
  lowStock?: string;
}>;

const currencyFormatter = new Intl.NumberFormat("en-US", {
  currency: "USD",
  style: "currency"
});

function getString(value: string | undefined) {
  return value?.trim() ?? "";
}

function toCurrency(value: Prisma.Decimal) {
  return currencyFormatter.format(Number(value));
}

function inputValue(value: Prisma.Decimal) {
  return value.toFixed(2);
}

function buildInventoryWhere({
  manufacturer,
  q,
  vinPrefix
}: {
  manufacturer: string;
  q: string;
  vinPrefix: string;
}): Prisma.InventoryWhereInput {
  const where: Prisma.InventoryWhereInput = {};

  if (q) {
    where.OR = [
      { partNumber: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { manufacturer: { contains: q, mode: "insensitive" } },
      { category: { contains: q, mode: "insensitive" } },
      { vinPrefix: { contains: q, mode: "insensitive" } },
      { binLocation: { contains: q, mode: "insensitive" } }
    ];
  }

  if (manufacturer) {
    where.manufacturer = { contains: manufacturer, mode: "insensitive" };
  }

  if (vinPrefix) {
    where.vinPrefix = { contains: vinPrefix, mode: "insensitive" };
  }

export default function InventoryPage() {
import type { Prisma } from "@prisma/client";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { enrichInventoryItem, saveInventoryItem, updateInventoryItem } from "./actions";

export const dynamic = "force-dynamic";

type InventorySearchParams = Promise<{
  q?: string;
  manufacturer?: string;
  vinPrefix?: string;
  lowStock?: string;
}>;

const currencyFormatter = new Intl.NumberFormat("en-US", {
  currency: "USD",
  style: "currency"
});

function getString(value: string | undefined) {
  return value?.trim() ?? "";
}

function toCurrency(value: Prisma.Decimal) {
  return currencyFormatter.format(Number(value));
}

function inputValue(value: Prisma.Decimal) {
  return value.toFixed(2);
}

function buildInventoryWhere({
  manufacturer,
  q,
  vinPrefix
}: {
  manufacturer: string;
  q: string;
  vinPrefix: string;
}): Prisma.InventoryWhereInput {
  const where: Prisma.InventoryWhereInput = {};

  if (q) {
    where.OR = [
      { partNumber: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { manufacturer: { contains: q, mode: "insensitive" } },
      { category: { contains: q, mode: "insensitive" } },
      { vinPrefix: { contains: q, mode: "insensitive" } },
      { binLocation: { contains: q, mode: "insensitive" } }
    ];
  }

  if (manufacturer) {
    where.manufacturer = { contains: manufacturer, mode: "insensitive" };
  }

  if (vinPrefix) {
    where.vinPrefix = { contains: vinPrefix, mode: "insensitive" };
  }

  return where;
}

export default async function InventoryPage({
  searchParams
}: {
  searchParams: InventorySearchParams;
}) {
  const params = await searchParams;
  const q = getString(params.q);
  const manufacturer = getString(params.manufacturer);
  const vinPrefix = getString(params.vinPrefix);
  const lowStockOnly = params.lowStock === "1";
  const where = buildInventoryWhere({ manufacturer, q, vinPrefix });

  const [totalCount, matchingCount, itemsForMetrics, queriedItems] = await Promise.all([
    prisma.inventory.count(),
    prisma.inventory.count({ where }),
    prisma.inventory.findMany({
      select: {
        quantityOnHand: true,
        reorderPoint: true
      }
    }),
    prisma.inventory.findMany({
      orderBy: [{ updatedAt: "desc" }, { partNumber: "asc" }],
      take: lowStockOnly ? 500 : 100,
      where
    })
  ]);

  const lowStockCount = itemsForMetrics.filter(
    (item) => item.quantityOnHand <= item.reorderPoint
  ).length;
  const inventoryRows = lowStockOnly
    ? queriedItems.filter((item) => item.quantityOnHand <= item.reorderPoint)
    : queriedItems;

  return (
    <div className="page-stack">
      <section className="hero">
        <div>
          <p className="eyebrow">Inventory database</p>
          <h2>Search and maintain the shop parts catalog.</h2>
          <p>
            The inventory table is ready for large part catalogs with indexed part numbers,
            VIN prefixes, pricing, stock counts, and shelf/bin locations.
            Search live PostgreSQL inventory records, add new parts, and edit stock counts,
            reorder points, pricing, VIN prefixes, and shelf/bin locations.
          </p>
        </div>
      </section>

      <section className="card">
        <h3>Starter inventory records</h3>
        <p className="section-copy">
          This page is currently wired with starter display data. The next step is replacing these
          rows with Prisma reads from the PostgreSQL inventory table.
      <section className="metric-grid" aria-label="Inventory metrics">
        <article className="card">
          <p className="metric-label">Total Parts</p>
          <p className="metric-value">{totalCount}</p>
          <p className="metric-note">All inventory records in PostgreSQL.</p>
        </article>
        <article className="card">
          <p className="metric-label">Matching Search</p>
          <p className="metric-value">{matchingCount}</p>
          <p className="metric-note">Records matching the current filters.</p>
        </article>
        <article className="card alert-card">
          <p className="metric-label">Low Stock</p>
          <p className="metric-value">{lowStockCount}</p>
          <p className="metric-note">Items at or below reorder point.</p>
        </article>
        <article className="card">
          <p className="metric-label">Showing</p>
          <p className="metric-value">{inventoryRows.length}</p>
          <p className="metric-note">Limited to the most recently updated records.</p>
        </article>
      </section>

      <section className="card">
        <h3>Search inventory</h3>
        <form className="filter-grid">
          <div className="field">
            <label htmlFor="q">Part, description, category, bin</label>
            <input
              defaultValue={q}
              id="q"
              name="q"
              placeholder="EV-CLIP, adhesive, A1..."
              type="search"
            />
          </div>
          <div className="field">
            <label htmlFor="manufacturer">Manufacturer</label>
            <input
              defaultValue={manufacturer}
              id="manufacturer"
              name="manufacturer"
              placeholder="Tesla, Rivian, Lucid..."
              type="search"
            />
          </div>
          <div className="field">
            <label htmlFor="vinPrefix">VIN prefix</label>
            <input defaultValue={vinPrefix} id="vinPrefix" name="vinPrefix" type="search" />
          </div>
          <label className="checkbox-field" htmlFor="lowStock">
            <input
              defaultChecked={lowStockOnly}
              id="lowStock"
              name="lowStock"
              type="checkbox"
              value="1"
            />
            Low stock only
          </label>
          <div className="button-row">
            <button className="button" type="submit">
              Search
            </button>
            <Link className="button secondary" href="/inventory">
              Clear
            </Link>
          </div>
        </form>
      </section>

      <section className="card">
        <h3>Add or update a part</h3>
        <p className="section-copy">
          This page is currently wired with starter display data. The next step is replacing these
          rows with Prisma reads from the PostgreSQL inventory table.
      <section className="metric-grid" aria-label="Inventory metrics">
        <article className="card">
          <p className="metric-label">Total Parts</p>
          <p className="metric-value">{totalCount}</p>
          <p className="metric-note">All inventory records in PostgreSQL.</p>
        </article>
        <article className="card">
          <p className="metric-label">Matching Search</p>
          <p className="metric-value">{matchingCount}</p>
          <p className="metric-note">Records matching the current filters.</p>
        </article>
        <article className="card alert-card">
          <p className="metric-label">Low Stock</p>
          <p className="metric-value">{lowStockCount}</p>
          <p className="metric-note">Items at or below reorder point.</p>
        </article>
        <article className="card">
          <p className="metric-label">Showing</p>
          <p className="metric-value">{inventoryRows.length}</p>
          <p className="metric-note">Limited to the most recently updated records.</p>
        </article>
      </section>

      <section className="card">
        <h3>Search inventory</h3>
        <form className="filter-grid">
          <div className="field">
            <label htmlFor="q">Part, description, category, bin</label>
            <input
              defaultValue={q}
              id="q"
              name="q"
              placeholder="EV-CLIP, adhesive, A1..."
              type="search"
            />
          </div>
          <div className="field">
            <label htmlFor="manufacturer">Manufacturer</label>
            <input
              defaultValue={manufacturer}
              id="manufacturer"
              name="manufacturer"
              placeholder="Tesla, Rivian, Lucid..."
              type="search"
            />
          </div>
          <div className="field">
            <label htmlFor="vinPrefix">VIN prefix</label>
            <input defaultValue={vinPrefix} id="vinPrefix" name="vinPrefix" type="search" />
          </div>
          <label className="checkbox-field" htmlFor="lowStock">
            <input
              defaultChecked={lowStockOnly}
              id="lowStock"
              name="lowStock"
              type="checkbox"
              value="1"
            />
            Low stock only
          </label>
          <div className="button-row">
            <button className="button" type="submit">
              Search
            </button>
            <Link className="button secondary" href="/inventory">
              Clear
            </Link>
          </div>
        </form>
      </section>

      <section className="card">
        <h3>Add or update a part</h3>
        <p className="section-copy">
          If the part number already exists, this form updates that inventory record. Prices are
          stored as cost and CCC list values for future leakage and invoicing calculations.
        </p>
        <form action={saveInventoryItem} className="inventory-form-grid">
          <div className="field">
            <label htmlFor="partNumber">Part number</label>
            <input id="partNumber" name="partNumber" required />
          </div>
          <div className="field wide-field">
            <label htmlFor="description">Description</label>
            <input id="description" name="description" />
          </div>
          <div className="field">
            <label htmlFor="manufacturerAdd">Manufacturer</label>
            <input id="manufacturerAdd" name="manufacturer" />
          </div>
          <div className="field">
            <label htmlFor="category">Category</label>
            <input id="category" name="category" />
          </div>
          <div className="field">
            <label htmlFor="vinPrefixAdd">VIN prefix</label>
            <input id="vinPrefixAdd" name="vinPrefix" />
          </div>
          <div className="field">
            <label htmlFor="binLocation">Bin location</label>
            <input id="binLocation" name="binLocation" />
          </div>
          <div className="field">
            <label htmlFor="quantityOnHand">On hand</label>
            <input defaultValue="0" id="quantityOnHand" min="0" name="quantityOnHand" type="number" />
          </div>
          <div className="field">
            <label htmlFor="reorderPoint">Reorder point</label>
            <input defaultValue="0" id="reorderPoint" min="0" name="reorderPoint" type="number" />
          </div>
          <div className="field">
            <label htmlFor="costPrice">Cost price</label>
            <input defaultValue="0.00" id="costPrice" min="0" name="costPrice" step="0.01" type="number" />
          </div>
          <div className="field">
            <label htmlFor="cccListPrice">CCC list price</label>
            <input
              defaultValue="0.00"
              id="cccListPrice"
              min="0"
              name="cccListPrice"
              step="0.01"
              type="number"
            />
          </div>
          <div className="field wide-field">
            <label htmlFor="imageUrl">Image URL</label>
            <input id="imageUrl" name="imageUrl" />
          </div>
          <div className="form-actions">
            <button className="button" type="submit">
              Save Part
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <h3>Live inventory records</h3>
        <p className="section-copy">
          Editing a row updates PostgreSQL immediately and refreshes this page. Use search filters
          above to narrow large catalogs.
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
                <th>Category</th>
                <th>VIN Prefix</th>
                <th>Bin</th>
                <th>On Hand</th>
                <th>Reorder</th>
                <th>Cost</th>
                <th>CCC List</th>
                <th>Image URL</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {inventoryRows.length === 0 ? (
                <tr>
                  <td colSpan={12}>No inventory records match the current filters.</td>
                </tr>
              ) : null}
              {inventoryRows.map((item) => {
                const isLow = item.quantityOnHand <= item.reorderPoint;

                return (
                  <tr key={item.partNumber}>
                    <td>
                      <strong>{item.partNumber}</strong>
                      {item.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          alt={`${item.partNumber} stock image`}
                          className="inventory-thumb"
                          src={item.imageUrl}
                        />
                      ) : null}
                    </td>
                    <td colSpan={11}>
                      <form action={updateInventoryItem} className="inventory-row-form">
                        <input name="id" type="hidden" value={item.id} />
                        <input defaultValue={item.description ?? ""} name="description" />
                        <input defaultValue={item.manufacturer ?? ""} name="manufacturer" />
                        <input defaultValue={item.category ?? ""} name="category" />
                        <input defaultValue={item.vinPrefix ?? ""} name="vinPrefix" />
                        <input defaultValue={item.binLocation ?? ""} name="binLocation" />
                        <input
                          aria-label={`Quantity on hand for ${item.partNumber}`}
                          defaultValue={item.quantityOnHand}
                          min="0"
                          name="quantityOnHand"
                          type="number"
                        />
                        <input
                          aria-label={`Reorder point for ${item.partNumber}`}
                          defaultValue={item.reorderPoint}
                          min="0"
                          name="reorderPoint"
                          type="number"
                        />
                        <input
                          aria-label={`Cost price for ${item.partNumber}`}
                          defaultValue={inputValue(item.costPrice)}
                          min="0"
                          name="costPrice"
                          step="0.01"
                          type="number"
                        />
                        <input
                          aria-label={`CCC list price for ${item.partNumber}`}
                          defaultValue={inputValue(item.cccListPrice)}
                          min="0"
                          name="cccListPrice"
                          step="0.01"
                          type="number"
                        />
                        <input
                          aria-label={`Image URL for ${item.partNumber}`}
                          defaultValue={item.imageUrl ?? ""}
                          name="imageUrl"
                          placeholder="Stock image URL"
                        />
                        <div className="inventory-row-actions">
                          <span className={`badge ${isLow ? "danger" : "success"}`}>
                            {isLow ? "Low" : "OK"}
                          </span>
                          <button className="button secondary" type="submit">
                            Save
                          </button>
                        </div>
                      </form>
                      <form action={enrichInventoryItem} className="inline-action-form">
                        <input name="partNumber" type="hidden" value={item.partNumber} />
                        <button className="button secondary" type="submit">
                          Enrich Blanks
                        </button>
                      </form>
                      <p className="metric-note">
                        Cost {toCurrency(item.costPrice)} / CCC {toCurrency(item.cccListPrice)}
                      </p>
                    </td>
                    <td>{item.reorderPoint}</td>
                    <td>{item.price}</td>
                <th>Category</th>
                <th>VIN Prefix</th>
                <th>Bin</th>
                <th>On Hand</th>
                <th>Reorder</th>
                <th>Cost</th>
                <th>CCC List</th>
                <th>Image URL</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {inventoryRows.length === 0 ? (
                <tr>
                  <td colSpan={12}>No inventory records match the current filters.</td>
                </tr>
              ) : null}
              {inventoryRows.map((item) => {
                const isLow = item.quantityOnHand <= item.reorderPoint;

                return (
                  <tr key={item.partNumber}>
                    <td>
                      <strong>{item.partNumber}</strong>
                      {item.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          alt={`${item.partNumber} stock image`}
                          className="inventory-thumb"
                          src={item.imageUrl}
                        />
                      ) : null}
                    </td>
                    <td colSpan={11}>
                      <form action={updateInventoryItem} className="inventory-row-form">
                        <input name="id" type="hidden" value={item.id} />
                        <input defaultValue={item.description ?? ""} name="description" />
                        <input defaultValue={item.manufacturer ?? ""} name="manufacturer" />
                        <input defaultValue={item.category ?? ""} name="category" />
                        <input defaultValue={item.vinPrefix ?? ""} name="vinPrefix" />
                        <input defaultValue={item.binLocation ?? ""} name="binLocation" />
                        <input
                          aria-label={`Quantity on hand for ${item.partNumber}`}
                          defaultValue={item.quantityOnHand}
                          min="0"
                          name="quantityOnHand"
                          type="number"
                        />
                        <input
                          aria-label={`Reorder point for ${item.partNumber}`}
                          defaultValue={item.reorderPoint}
                          min="0"
                          name="reorderPoint"
                          type="number"
                        />
                        <input
                          aria-label={`Cost price for ${item.partNumber}`}
                          defaultValue={inputValue(item.costPrice)}
                          min="0"
                          name="costPrice"
                          step="0.01"
                          type="number"
                        />
                        <input
                          aria-label={`CCC list price for ${item.partNumber}`}
                          defaultValue={inputValue(item.cccListPrice)}
                          min="0"
                          name="cccListPrice"
                          step="0.01"
                          type="number"
                        />
                        <input
                          aria-label={`Image URL for ${item.partNumber}`}
                          defaultValue={item.imageUrl ?? ""}
                          name="imageUrl"
                          placeholder="Stock image URL"
                        />
                        <div className="inventory-row-actions">
                          <span className={`badge ${isLow ? "danger" : "success"}`}>
                            {isLow ? "Low" : "OK"}
                          </span>
                          <button className="button secondary" type="submit">
                            Save
                          </button>
                        </div>
                      </form>
                      <form action={enrichInventoryItem} className="inline-action-form">
                        <input name="partNumber" type="hidden" value={item.partNumber} />
                        <button className="button secondary" type="submit">
                          Enrich Blanks
                        </button>
                      </form>
                      <p className="metric-note">
                        Cost {toCurrency(item.costPrice)} / CCC {toCurrency(item.cccListPrice)}
                      </p>
                    </td>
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
