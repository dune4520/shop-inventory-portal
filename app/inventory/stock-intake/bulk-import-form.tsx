"use client";

import { useFormState, useFormStatus } from "react-dom";
import { bulkImportInventoryCsv } from "./actions";
import { initialBulkImportState } from "./form-state";

function ImportButton() {
  const { pending } = useFormStatus();

  return (
    <button className="button" disabled={pending} type="submit">
      {pending ? "Importing..." : "Import CSV"}
    </button>
  );
}

export function BulkInventoryImportForm() {
  const [formState, formAction] = useFormState(bulkImportInventoryCsv, initialBulkImportState);

  return (
    <form action={formAction} className="inventory-form-grid" key={formState.ok ? formState.message : "bulk-import"}>
      {formState.error ? (
        <p className="form-banner error wide-field" role="alert">
          {formState.error}
        </p>
      ) : null}

      {formState.message ? (
        <p className="form-banner success wide-field" role="status">
          {formState.message}
        </p>
      ) : null}

      <div className="field wide-field">
        <label htmlFor="csvFile">Inventory CSV file</label>
        <input accept=".csv,text/csv" id="csvFile" name="csvFile" required type="file" />
      </div>

      <label className="checkbox-field wide-field" htmlFor="replaceQuantityCsv">
        <input id="replaceQuantityCsv" name="replaceQuantity" type="checkbox" />
        Replace on-hand quantities instead of adding CSV quantities to existing stock
      </label>

      <p className="section-copy wide-field">
        Required headers: <code>partNumber, quantityOnHand</code>. Optional: description, manufacturer,
        category, binLocation, reorderPoint, costPrice, cccListPrice, vinPrefix. Use this for initial
        loads of ~1000 part numbers. Import in batches if needed (5000 row limit per file).
      </p>

      <div className="button-row wide-field">
        <a
          className="button secondary"
          download="inventory-import-template.csv"
          href="/templates/inventory-import-template.csv"
        >
          Download CSV template
        </a>
      </div>

      <div className="form-actions wide-field">
        <ImportButton />
      </div>
    </form>
  );
}
