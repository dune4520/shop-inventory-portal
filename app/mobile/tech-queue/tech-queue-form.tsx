"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { previewPartLookup, recordTechnicianPartUse } from "./actions";
import { initialRecordPartUseState, type PartLookupPreview } from "./form-state";
import { BarcodeScannerField } from "./barcode-scanner-field";

type RepairOrderOption = {
  id: number;
  roNumber: string;
  vehicleYearMakeModel: string | null;
  vin: string;
};

type InventorySuggestion = {
  description: string | null;
  partNumber: string;
  quantityOnHand: number;
};

function SubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button className="button" disabled={disabled || pending} type="submit">
      {pending ? "Saving..." : "Record Used Part"}
    </button>
  );
}

export function TechQueueForm({
  activeRepairOrders,
  inventorySuggestions
}: {
  activeRepairOrders: RepairOrderOption[];
  inventorySuggestions: InventorySuggestion[];
}) {
  const [formState, formAction] = useFormState(recordTechnicianPartUse, initialRecordPartUseState);
  const [lookupPending, startLookupTransition] = useTransition();
  const [partNumber, setPartNumber] = useState("");
  const [description, setDescription] = useState("");
  const [lookupPreview, setLookupPreview] = useState<PartLookupPreview | null>(null);
  const [lookupMessage, setLookupMessage] = useState<string | null>(null);

  function runPartLookup(nextPartNumber: string) {
    const normalized = nextPartNumber.trim();
    if (!normalized) {
      setLookupPreview(null);
      setLookupMessage(null);
      return;
    }

    startLookupTransition(async () => {
      const preview = await previewPartLookup(normalized);
      setLookupPreview(preview);

      if (preview.description && !description.trim()) {
        setDescription(preview.description);
      }

      if (preview.error) {
        setLookupMessage(preview.error);
        return;
      }

      if (preview.inCatalog) {
        setLookupMessage(
          `Found in inventory (${preview.quantityOnHand ?? 0} on hand)${preview.manufacturer ? ` · ${preview.manufacturer}` : ""}.`
        );
        return;
      }

      if (preview.sourceName) {
        setLookupMessage(
          `Internet lookup via ${preview.sourceName}${preview.manufacturer ? ` · ${preview.manufacturer}` : ""}. Review description, then tap Record Used Part.`
        );
        return;
      }

      setLookupMessage("Part number ready. Add a description if needed, then tap Record Used Part.");
    });
  }

  function handlePartNumberChange(nextPartNumber: string) {
    setPartNumber(nextPartNumber);
  }

  function handlePartNumberScanned(nextPartNumber: string) {
    setPartNumber(nextPartNumber);
    runPartLookup(nextPartNumber);
  }

  const noRepairOrders = activeRepairOrders.length === 0;

  return (
    <form
      action={formAction}
      className="mobile-form"
      key={formState.ok ? formState.message : "tech-queue-form"}
    >
      {formState.error ? (
        <p className="form-banner error" role="alert">
          {formState.error}
        </p>
      ) : null}

      {formState.message ? (
        <p className="form-banner success" role="status">
          {formState.message}{" "}
          <Link href="/inventory">View inventory</Link>
        </p>
      ) : null}

      {noRepairOrders ? (
        <p className="form-banner warning" role="alert">
          No active repair orders are available.{" "}
          <Link href="/repair-orders">Create an active RO first</Link>, then return here to record
          part usage.
        </p>
      ) : null}

      <div className="field">
        <label htmlFor="roId">Active repair order</label>
        <select defaultValue={activeRepairOrders[0]?.id ?? ""} id="roId" name="roId" required>
          {noRepairOrders ? <option value="">No active repair orders</option> : null}
          {activeRepairOrders.map((order) => (
            <option key={order.id} value={order.id}>
              {order.roNumber} - {order.vehicleYearMakeModel ?? order.vin}
            </option>
          ))}
        </select>
      </div>

      <BarcodeScannerField
        onPartNumberChange={handlePartNumberChange}
        onPartNumberScanned={handlePartNumberScanned}
        partNumber={partNumber}
        suggestions={inventorySuggestions}
      />

      {lookupPending ? <p className="lookup-status">Looking up part information...</p> : null}

      {lookupMessage ? <p className="lookup-status">{lookupMessage}</p> : null}

      {lookupPreview?.imageUrl ? (
        <div className="part-preview-card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" className="part-preview-image" src={lookupPreview.imageUrl} />
          <div>
            <p className="part-preview-title">
              {lookupPreview.manufacturer ?? "Part lookup"} · {lookupPreview.partNumber}
            </p>
            {lookupPreview.category ? <p className="part-preview-meta">{lookupPreview.category}</p> : null}
            {lookupPreview.sourceUrl ? (
              <a className="part-preview-link" href={lookupPreview.sourceUrl} rel="noreferrer" target="_blank">
                Open source
              </a>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="field">
        <label htmlFor="description">Description</label>
        <input
          id="description"
          name="description"
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Filled from inventory or internet lookup when available"
          value={description}
        />
        <button
          className="button secondary lookup-button"
          disabled={lookupPending || !partNumber.trim()}
          onClick={() => runPartLookup(partNumber)}
          type="button"
        >
          {lookupPending ? "Looking up..." : "Look Up Part Info"}
        </button>
      </div>

      <div className="field">
        <label htmlFor="quantityRequested">Quantity used</label>
        <input defaultValue="1" id="quantityRequested" min="1" name="quantityRequested" type="number" />
      </div>

      <label className="checkbox-field" htmlFor="isInEms">
        <input id="isInEms" name="isInEms" type="checkbox" />
        Already listed on EMS estimate
      </label>

      <SubmitButton disabled={noRepairOrders || !partNumber.trim()} />

      <p className="scanner-footnote">
        Recording a part adds it to the inventory catalog if needed (quantity starts at 0) and attaches
        it to the selected repair order. Set stock quantities on the Inventory page.
      </p>
    </form>
  );
}
