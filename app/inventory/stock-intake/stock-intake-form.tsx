"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { BarcodeScannerField } from "../../mobile/tech-queue/barcode-scanner-field";
import { previewStockPartLookup, receiveStockItem } from "./actions";
import { initialStockIntakeState } from "./form-state";
import type { InventoryPartPreview } from "@/services/inventoryPartPreview";

function SaveStockButton({ disabled, label }: { disabled: boolean; label: string }) {
  const { pending } = useFormStatus();

  return (
    <button className="button" disabled={disabled || pending} type="submit">
      {pending ? "Saving..." : label}
    </button>
  );
}

export function StockIntakeForm({
  inventorySuggestions,
  mobileLayout = false,
  quickScanMode = false,
  saveButtonLabel = "Save To Inventory"
}: {
  inventorySuggestions: Array<{
    description: string | null;
    partNumber: string;
    quantityOnHand: number;
  }>;
  mobileLayout?: boolean;
  quickScanMode?: boolean;
  saveButtonLabel?: string;
}) {
  const [formState, formAction] = useFormState(receiveStockItem, initialStockIntakeState);
  const [lookupPending, startLookupTransition] = useTransition();
  const [formGeneration, setFormGeneration] = useState(0);
  const [savedThisSession, setSavedThisSession] = useState(0);
  const [partNumber, setPartNumber] = useState("");
  const [description, setDescription] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [category, setCategory] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [lookupPreview, setLookupPreview] = useState<InventoryPartPreview | null>(null);
  const [lookupMessage, setLookupMessage] = useState<string | null>(null);
  const [lastSuccessMessage, setLastSuccessMessage] = useState<string | null>(null);
  const processedSuccessMessage = useRef<string | null>(null);

  function resetForNextScan() {
    setPartNumber("");
    setDescription("");
    setManufacturer("");
    setCategory("");
    setImageUrl("");
    setLookupPreview(null);
    setLookupMessage("Ready for the next barcode. Tap Take Photo of Barcode.");
    setFormGeneration((current) => current + 1);
  }

  function applyPreview(preview: InventoryPartPreview) {
    setLookupPreview(preview);

    if (preview.description) {
      setDescription(preview.description);
    }

    if (preview.manufacturer) {
      setManufacturer(preview.manufacturer);
    }

    if (preview.category) {
      setCategory(preview.category);
    }

    if (preview.imageUrl) {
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
          `Already in inventory (${preview.quantityOnHand ?? 0} on hand). Set quantity below, then save to add stock.`
        );
        return;
      }

      if (preview.sourceName) {
        setLookupMessage(
          `Loaded from ${preview.sourceName}${preview.imageUrl ? " with photo" : ""}. Set quantity and save — no repair order needed.`
        );
        return;
      }

      setLookupMessage("Part number ready. Set quantity and save to inventory.");
    });
  }

  useEffect(() => {
    if (
      formState.ok &&
      formState.message &&
      formState.message !== processedSuccessMessage.current
    ) {
      processedSuccessMessage.current = formState.message;
      setLastSuccessMessage(formState.message);
      setSavedThisSession((current) => current + 1);
    }
  }, [formState.message, formState.ok]);

  const showQuickScan = quickScanMode || mobileLayout;

  return (
    <div className="stock-intake-stack">
      {lastSuccessMessage ? (
        <p className="form-banner success" role="status">
          {lastSuccessMessage}{" "}
          <Link href="/inventory">View inventory</Link>
          {savedThisSession > 0 ? (
            <span className="session-count"> · {savedThisSession} saved this session</span>
          ) : null}
        </p>
      ) : null}

      {formState.error ? (
        <p className="form-banner error" role="alert">
          {formState.error}
        </p>
      ) : null}

      <form
        action={formAction}
        className={mobileLayout ? "mobile-form" : "inventory-form-grid"}
        key={`stock-intake-${formGeneration}`}
      >
        {showQuickScan ? (
          <p className="scanner-guidance wide-field">
            <strong>Barcode scan mode:</strong> take a photo of the label, confirm quantity, then save.
            No repair order is attached.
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

        {lookupPending ? (
          <p className="lookup-status wide-field">Looking up part photo and description...</p>
        ) : null}
        {lookupMessage ? <p className="lookup-status wide-field">{lookupMessage}</p> : null}

        {lookupPreview?.imageUrl ? (
          <div className="part-preview-card wide-field">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt="" className="part-preview-image" src={lookupPreview.imageUrl} />
            <div>
              <p className="part-preview-title">
                {lookupPreview.manufacturer ?? "Part preview"} · {lookupPreview.partNumber}
              </p>
              {lookupPreview.category ? (
                <p className="part-preview-meta">{lookupPreview.category}</p>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="field">
          <label htmlFor="quantityOnHand">Quantity to receive</label>
          <input defaultValue="1" id="quantityOnHand" min="1" name="quantityOnHand" required type="number" />
        </div>

        <div className="field">
          <label htmlFor="binLocation">Bin location</label>
          <input id="binLocation" name="binLocation" placeholder="A1, B4, etc." />
        </div>

        {!showQuickScan ? (
          <label className="checkbox-field wide-field" htmlFor="replaceQuantity">
            <input id="replaceQuantity" name="replaceQuantity" type="checkbox" />
            Replace on-hand quantity instead of adding to existing stock
          </label>
        ) : null}

        {showQuickScan ? (
          <details className="wide-field stock-intake-details">
            <summary>More fields (description, pricing, replace quantity)</summary>
            <div className="stock-intake-details-body">
              <label className="checkbox-field" htmlFor="replaceQuantity">
                <input id="replaceQuantity" name="replaceQuantity" type="checkbox" />
                Replace on-hand quantity instead of adding
              </label>
              <div className="field">
                <label htmlFor="description">Description</label>
                <input
                  id="description"
                  name="description"
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Auto-filled from internet lookup when available"
                  value={description}
                />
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
                <input
                  id="category"
                  name="category"
                  onChange={(event) => setCategory(event.target.value)}
                  value={category}
                />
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
              <div className="field">
                <label htmlFor="imageUrl">Image URL</label>
                <input
                  id="imageUrl"
                  name="imageUrl"
                  onChange={(event) => setImageUrl(event.target.value)}
                  value={imageUrl}
                />
              </div>
              <button
                className="button secondary lookup-button"
                disabled={lookupPending || !partNumber.trim()}
                onClick={() => runPartLookup(partNumber)}
                type="button"
              >
                {lookupPending ? "Looking up..." : "Refresh Lookup"}
              </button>
            </div>
          </details>
        ) : (
          <>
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
              <input
                id="category"
                name="category"
                onChange={(event) => setCategory(event.target.value)}
                value={category}
              />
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
              <input
                id="imageUrl"
                name="imageUrl"
                onChange={(event) => setImageUrl(event.target.value)}
                value={imageUrl}
              />
            </div>
          </>
        )}

        <div className="form-actions wide-field">
          <SaveStockButton disabled={!partNumber.trim()} label={saveButtonLabel} />
          {showQuickScan && lastSuccessMessage ? (
            <button className="button secondary" onClick={resetForNextScan} type="button">
              Scan next part
            </button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
