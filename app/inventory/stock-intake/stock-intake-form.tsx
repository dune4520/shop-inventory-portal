"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { BarcodeScannerField } from "../../mobile/tech-queue/barcode-scanner-field";
import { previewStockPartLookup, receiveStockItem } from "./actions";
import { initialStockIntakeState } from "./form-state";
import type { InventoryPartPreview } from "@/services/inventoryPartPreview";

function SaveStockButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button className="button" disabled={disabled || pending} type="submit">
      {pending ? "Saving..." : "Save To Inventory"}
    </button>
  );
}

export function StockIntakeForm({
  inventorySuggestions,
  mobileLayout = false
}: {
  inventorySuggestions: Array<{
    description: string | null;
    partNumber: string;
    quantityOnHand: number;
  }>;
  mobileLayout?: boolean;
}) {
  const [formState, formAction] = useFormState(receiveStockItem, initialStockIntakeState);
  const [lookupPending, startLookupTransition] = useTransition();
  const [partNumber, setPartNumber] = useState("");
  const [description, setDescription] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [category, setCategory] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [lookupPreview, setLookupPreview] = useState<InventoryPartPreview | null>(null);
  const [lookupMessage, setLookupMessage] = useState<string | null>(null);

  function applyPreview(preview: InventoryPartPreview) {
    setLookupPreview(preview);

    if (preview.description && !description.trim()) {
      setDescription(preview.description);
    }

    if (preview.manufacturer && !manufacturer.trim()) {
      setManufacturer(preview.manufacturer);
    }

    if (preview.category && !category.trim()) {
      setCategory(preview.category);
    }

    if (preview.imageUrl && !imageUrl.trim()) {
      setImageUrl(preview.imageUrl);
    }
  }

  function runPartLookup(nextPartNumber: string) {
    const normalized = nextPartNumber.trim();
    if (!normalized) {
      setLookupPreview(null);
      setLookupMessage(null);
      return;
    }

    startLookupTransition(async () => {
      const preview = await previewStockPartLookup(normalized);
      applyPreview(preview);

      if (preview.error) {
        setLookupMessage(preview.error);
        return;
      }

      if (preview.inCatalog) {
        setLookupMessage(
          `Already in inventory (${preview.quantityOnHand ?? 0} on hand). Enter quantity to add or replace stock below.`
        );
        return;
      }

      if (preview.sourceName) {
        setLookupMessage(
          `Loaded from ${preview.sourceName}${preview.imageUrl ? " with photo" : ""}. Review fields, then Save To Inventory.`
        );
        return;
      }

      setLookupMessage("Part number ready. Enter quantity and save.");
    });
  }

  return (
    <form
      action={formAction}
      className={mobileLayout ? "mobile-form" : "inventory-form-grid"}
      key={formState.ok ? formState.message : "stock-intake-form"}
    >
      {formState.error ? (
        <p className="form-banner error wide-field" role="alert">
          {formState.error}
        </p>
      ) : null}

      {formState.message ? (
        <p className="form-banner success wide-field" role="status">
          {formState.message} <Link href="/inventory">View inventory</Link>
        </p>
      ) : null}

      <div className={mobileLayout ? "scanner-stack" : "wide-field"}>
        <BarcodeScannerField
          onPartNumberChange={setPartNumber}
          onPartNumberScanned={(value) => {
            setPartNumber(value);
            runPartLookup(value);
          }}
          partNumber={partNumber}
          suggestions={inventorySuggestions}
        />
      </div>

      {lookupPending ? <p className="lookup-status wide-field">Looking up part photo and description...</p> : null}
      {lookupMessage ? <p className="lookup-status wide-field">{lookupMessage}</p> : null}

      {lookupPreview?.imageUrl ? (
        <div className="part-preview-card wide-field">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" className="part-preview-image" src={lookupPreview.imageUrl} />
          <div>
            <p className="part-preview-title">
              {lookupPreview.manufacturer ?? "Part preview"} · {lookupPreview.partNumber}
            </p>
            {lookupPreview.category ? <p className="part-preview-meta">{lookupPreview.category}</p> : null}
          </div>
        </div>
      ) : null}

      <div className="field">
        <label htmlFor="quantityOnHand">Quantity to receive</label>
        <input defaultValue="1" id="quantityOnHand" min="1" name="quantityOnHand" required type="number" />
      </div>

      <label className="checkbox-field wide-field" htmlFor="replaceQuantity">
        <input id="replaceQuantity" name="replaceQuantity" type="checkbox" />
        Replace on-hand quantity instead of adding to existing stock
      </label>

      <div className="field wide-field">
        <label htmlFor="description">Description</label>
        <input
          id="description"
          name="description"
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Auto-filled from internet lookup when available"
          value={description}
        />
        <button
          className="button secondary lookup-button"
          disabled={lookupPending || !partNumber.trim()}
          onClick={() => runPartLookup(partNumber)}
          type="button"
        >
          {lookupPending ? "Looking up..." : "Refresh Lookup"}
        </button>
      </div>

      <div className="field">
        <label htmlFor="manufacturer">Manufacturer</label>
        <input
          id="manufacturer"
          name="manufacturer"
          onChange={(event) => setManufacturer(event.target.value)}
          value={manufacturer}
        />
      </div>

      <div className="field">
        <label htmlFor="category">Category</label>
        <input id="category" name="category" onChange={(event) => setCategory(event.target.value)} value={category} />
      </div>

      <div className="field">
        <label htmlFor="binLocation">Bin location</label>
        <input id="binLocation" name="binLocation" placeholder="A1, B4, etc." />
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
        <input defaultValue="0.00" id="cccListPrice" min="0" name="cccListPrice" step="0.01" type="number" />
      </div>

      <div className="field wide-field">
        <label htmlFor="imageUrl">Image URL</label>
        <input
          id="imageUrl"
          name="imageUrl"
          onChange={(event) => setImageUrl(event.target.value)}
          placeholder="Saved locally under /images/inventory when lookup finds a photo"
          value={imageUrl}
        />
      </div>

      <div className="form-actions wide-field">
        <SaveStockButton disabled={!partNumber.trim()} />
      </div>

      <p className="scanner-footnote wide-field">
        This adds stock to inventory only — no repair order is required. For RO usage, use Tech Mobile
        Queue.
      </p>
    </form>
  );
}
