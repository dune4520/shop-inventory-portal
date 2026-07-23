# Body Shop Inventory Portal

A full-stack business web portal built with Next.js App Router, TypeScript, Tailwind CSS, Prisma ORM, and PostgreSQL.

## Getting Started

1. Install Node.js and npm.
2. Install dependencies:

```bash
npm install
```

3. Copy `.env.example` to `.env` and update `DATABASE_URL` for your PostgreSQL database.
4. Apply the database schema, generate the Prisma client, and seed starter users:

```bash
npm run prisma:migrate
npm run prisma:generate
npm run prisma:seed
```

5. Start the development server:

```bash
npm run dev
```

For a shop server, build once and run the production server instead of the development compiler:

```bash
npm run build
npm run start:network
```

Then open the app from the server at `http://localhost:3000`, or from another shop device at `http://SERVER_IP_ADDRESS:3000`.

## Database

The Prisma schema in `prisma/schema.prisma` defines the PostgreSQL database foundation for:

- `users`
- `inventory`
- `repair_orders`
- `ro_parts`
- `leakage_logs`

The initial SQL migration is available at `prisma/migrations/000_init/migration.sql`.

### User roles

Starter user roles are included for the shop workflow:

- `OWNER`
- `TECHNICIAN`
- `PRODUCTION_MANAGER`
- `PARTS_MANAGER`
- `ESTIMATOR`

The seed script creates starter accounts using safe placeholder passwords. Override them before seeding by setting these environment variables:

```bash
SEED_OWNER_PASSWORD="your-owner-password"
SEED_MANAGER_PASSWORD="your-manager-password"
SEED_PARTS_MANAGER_PASSWORD="your-parts-password"
SEED_TECH_PASSWORD="your-tech-password"
SEED_ESTIMATOR_PASSWORD="your-estimator-password"
npm run prisma:seed
```

### Inventory performance

The inventory table is indexed on `part_number` and `vin_prefix` so large part catalogs can be searched quickly by barcode, part number, or vehicle prefix.
Owners can create additional staff accounts at `/users`. Supported staff roles are:

- `OWNER`
- `PRODUCTION_MANAGER`
- `PARTS_MANAGER`
- `ESTIMATOR`
- `TECHNICIAN`

The `/users` page can create users, update names/roles, activate/deactivate users, and reset passwords.

### Inventory performance

The inventory table is indexed on `part_number` and `vin_prefix` so large part catalogs can be searched quickly by barcode, part number, or vehicle prefix.
Owners can create additional staff accounts at `/users`. Supported staff roles are:

- `OWNER`
- `PRODUCTION_MANAGER`
- `PARTS_MANAGER`
- `ESTIMATOR`
- `TECHNICIAN`

The `/users` page can create users, update names/roles, activate/deactivate users, and reset passwords.

### Inventory performance

The inventory table is indexed on `part_number` and `vin_prefix` so large part catalogs can be searched quickly by barcode, part number, or vehicle prefix.

### Part enrichment framework

New part numbers entered through inventory, repair orders, or the mobile technician scanner call `src/services/partEnrichment.ts`.

The framework only fills blank public metadata fields and does not overwrite human-entered values. It can fill:

- `description`
- `manufacturer`
- `category`
- `vin_prefix` when an approved provider returns it
- `image_url`

It intentionally does not guess shop-specific fields like bin location, quantity on hand, reorder point, cost, or CCC list price.

A no-key DuckDuckGo Instant Answer lookup is enabled by default for basic public internet enrichment. Disable it with:

```bash
PART_ENRICHMENT_PUBLIC_WEB="false"
```

### Optional AI enrichment (recommended for shop catalog quality)

Set an OpenAI API key on the server to enable the AI enrichment engine. After a barcode is decoded, the server:

1. Searches public web results for that part number
2. Sends those snippets to the model
3. Returns structured inventory fields (`description`, `manufacturer`, `category`, `sourceUrl`)

```bash
OPENAI_API_KEY="sk-..."
OPENAI_PART_MODEL="gpt-4o-mini"
PART_ENRICHMENT_AI="true"
```

Disable AI enrichment without removing the key:

```bash
PART_ENRICHMENT_AI="false"
```

AI enrichment improves description quality. Product photos still come from page Open Graph / image search when available and are cached under `public/images/inventory/`.

For better automotive results, connect a real approved catalog/search provider by setting:

```bash
PART_ENRICHMENT_CATALOG_URL="https://your-approved-provider.example.com/part-lookup"
```

The provider should accept a `partNumber` query parameter and return JSON like:

```json
{
  "description": "Front bumper retaining clip",
  "manufacturer": "Tesla",
  "category": "Fasteners",
  "vinPrefix": "7SAY",
  "imageUrl": "https://example.com/images/part.jpg",
  "sourceName": "Approved Catalog",
  "sourceUrl": "https://example.com/parts/ABC123"
}
```

Direct scraping of arbitrary search result pages is intentionally not implemented; plug in an approved catalog/search API for production-grade coverage.

## CCC ONE EMS import/export portal

The `/ems` page imports EMS-style repair order files into `repair_orders` and `ro_parts`, then exports CSV files for repair orders/parts or inventory.

Supported starter import formats:

### CSV

Use headers such as:

```csv
roNumber,customerName,vin,vehicleYearMakeModel,partNumber,description,quantityRequested,cccListPrice,costPrice
RO-1001,Jane Customer,7SAYGDEE0PA123456,2024 Tesla Model Y,1081401-E0-D,Front fender left,1,450.00,275.00
```

### Pipe-delimited text

```text
RO|RO-1001|Jane Customer|7SAYGDEE0PA123456|2024 Tesla Model Y
PART|1081401-E0-D|Front fender left|1|450.00|275.00
```

### JSON

```json
{
  "roNumber": "RO-1001",
  "customerName": "Jane Customer",
  "vin": "7SAYGDEE0PA123456",
  "vehicleYearMakeModel": "2024 Tesla Model Y",
  "parts": [
    {
      "partNumber": "1081401-E0-D",
      "description": "Front fender left",
      "quantityRequested": 1,
      "cccListPrice": "450.00",
      "costPrice": "275.00"
    }
  ]
}
```

Imported EMS parts are marked `is_in_ems = true`, cross-referenced with inventory, and routed to either `Pending Stock Allocation` or `Needs Ordering`.

## Ordering queue

The `/ordering` page tracks RO parts with ordering statuses:

- `Needs Ordering`
- `Ordered`
- `Arrived`

Parts managers can update PO number, vendor/procurement source, ETA, carrier status, and delay flag. Quick actions are available to mark parts as ordered or arrived. The page is available to `OWNER`, `PARTS_MANAGER`, and `PRODUCTION_MANAGER` roles.

## Production approval queue

The `/production` page is available to `OWNER` and `PRODUCTION_MANAGER` roles. It shows RO parts in `Pending Stock Allocation`.

- **Approve and Deduct** checks inventory stock, deducts the requested quantity, marks the RO part `Allocated`, stores the allocated quantity, and timestamps `allocated_at`.
- **Move to Ordering** rejects stock allocation and changes the part to `Needs Ordering`.
- If stock is insufficient during approval, the part is automatically moved to `Needs Ordering` so the parts manager can handle it in `/ordering`.

## Notifications

The `/notifications` page shows internal alerts targeted to the signed-in user's role or email.

Notifications are created for:

- stock allocation approvals
- parts moved to ordering
- ordering delay warnings
- parts marked ordered
- parts marked arrived

Users can mark individual notifications read or mark all of their notifications read.

## Vendor receiving and OCR

The `/receiving` page lets parts managers upload vendor invoice photos or PDFs, run OCR extraction, review parsed line items, and safely post received parts into inventory.

Workflow:

1. Upload a PDF, JPG, or PNG vendor invoice (optional repair order link improves RO part matching).
2. OCR extracts vendor name, invoice number, PO number, and line items.
3. Review and correct part numbers, quantities, costs, and RO part matches.
4. Approve to increment `inventory.quantity_on_hand`, update part cost when provided, and mark matched RO parts as `Arrived`.

Database tables:

- `vendor_invoices`
- `vendor_invoice_lines`

Uploaded source files are stored locally under `data/receiving/` and are ignored by git.

Dependencies used for OCR:

- `tesseract.js` for image OCR
- `pdf-parse` for PDF text extraction
- `sharp` for image preprocessing

## Invoicing and QuickBooks

The `/invoicing` page creates local invoice snapshots from repair order parts and syncs them to QuickBooks.

Use the **Create new invoice** form at the top of `/invoicing` to select an RO and create or refresh its local invoice before syncing to QuickBooks.

QuickBooks sync behavior:

- Finds or creates a QuickBooks customer by customer display name.
- Finds an existing QuickBooks invoice by local invoice number (`RO-{ro_number}`), or uses the stored QuickBooks invoice id.
- Updates the existing QuickBooks invoice when possible; otherwise creates a new invoice.
- Stores QuickBooks customer id, invoice id, sync token, sync timestamp, and sync errors locally.

Required QuickBooks environment values:

```bash
QUICKBOOKS_ENVIRONMENT="sandbox"
QUICKBOOKS_REALM_ID=""
QUICKBOOKS_ACCESS_TOKEN=""
QUICKBOOKS_TAX_CODE_ID="TAX"
```

For invoice line items, either provide an existing service item:

```bash
QUICKBOOKS_ITEM_ID=""
```

Or allow the app to create/find a generic service item by name, which requires an income account:

```bash
QUICKBOOKS_ITEM_NAME="Body Shop Parts"
QUICKBOOKS_INCOME_ACCOUNT_ID=""
```
