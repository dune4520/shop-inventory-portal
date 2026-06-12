"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { createPhotoPreviewUrl, decodeBarcodeFromPhoto } from "@/lib/decodeBarcodeFromPhoto";
import { normalizePartNumber } from "@/lib/normalizePartNumber";
import {
  buildScannerGuidance,
  getScannerEnvironment,
  mapCameraError
} from "@/lib/mobileScanner";

/** Change when scanner UX updates — visible on phone to confirm deploy. */
export const SCANNER_BUILD_LABEL = "http-photo-v5";

type InventorySuggestion = {
  description: string | null;
  partNumber: string;
  quantityOnHand: number;
};

type ScannerStatus = "idle" | "starting" | "scanning" | "found" | "error";

export function BarcodeScannerField({
  onPartNumberChange,
  onPartNumberScanned,
  partNumber,
  suggestions
}: {
  onPartNumberChange: (value: string) => void;
  onPartNumberScanned?: (value: string) => void;
  partNumber: string;
  suggestions: InventorySuggestion[];
}) {
  const scannerRegionId = useId().replace(/:/g, "");
  const photoInputId = useId().replace(/:/g, "");
  const html5ScannerRef = useRef<Html5Qrcode | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const [status, setStatus] = useState<ScannerStatus>("idle");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [environment] = useState(() => getScannerEnvironment());
  const [message, setMessage] = useState(() => buildScannerGuidance(getScannerEnvironment()));

  function clearPreviewUrl() {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
  }

  function applyScanResult(scannedText: string, sourceLabel: string) {
    const value = normalizePartNumber(scannedText);
    if (!value) {
      setStatus("error");
      setMessage("Barcode was read but the part number looked invalid. Type it manually below.");
      return;
    }

    onPartNumberChange(value);
    onPartNumberScanned?.(value);
    setStatus("found");
    setMessage(`${sourceLabel}: ${value}. Looking up part details...`);
  }

  async function stopLiveScanner() {
    const scanner = html5ScannerRef.current;
    if (!scanner) {
      return;
    }

    try {
      if (scanner.isScanning) {
        await scanner.stop();
      }
      await scanner.clear();
    } catch {
      // Scanner may already be stopped during unmount.
    } finally {
      html5ScannerRef.current = null;
      setStatus((current) => (current === "found" ? "found" : "idle"));
    }
  }

  async function startLiveScanner() {
    if (!environment.canUseLiveCamera) {
      setStatus("error");
      setMessage(buildScannerGuidance(environment));
      return;
    }

    await stopLiveScanner();
    setStatus("starting");
    setMessage("Requesting camera permission...");

    const scanner = new Html5Qrcode(scannerRegionId, {
      verbose: false
    });
    html5ScannerRef.current = scanner;

    try {
      await scanner.start(
        {
          facingMode: { ideal: "environment" }
        },
        {
          aspectRatio: 1.777778,
          disableFlip: false,
          fps: 10,
          qrbox: (viewfinderWidth, viewfinderHeight) => {
            const width = Math.min(viewfinderWidth * 0.85, 320);
            const height = Math.min(viewfinderHeight * 0.45, 180);
            return {
              height: Math.max(Math.floor(height), 120),
              width: Math.max(Math.floor(width), 220)
            };
          }
        },
        (decodedText) => {
          applyScanResult(decodedText, "Live scan");
          void stopLiveScanner();
        },
        () => {
          // Ignore per-frame decode misses while the camera is active.
        }
      );

      setStatus("scanning");
      setMessage("Camera is active. Hold the barcode steady inside the frame.");
    } catch (error) {
      html5ScannerRef.current = null;
      setStatus("error");
      setMessage(mapCameraError(error));
    }
  }

  async function handlePhotoSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setStatus("starting");
    setMessage(`Photo received (${Math.max(1, Math.round(file.size / 1024))} KB). Reading barcode...`);
    clearPreviewUrl();

    try {
      const nextPreviewUrl = await createPhotoPreviewUrl(file);
      previewUrlRef.current = nextPreviewUrl;
      setPreviewUrl(nextPreviewUrl);

      const decodedText = await decodeBarcodeFromPhoto(file, scannerRegionId);
      applyScanResult(decodedText, "Photo scan");
    } catch (error) {
      setStatus("error");
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to read a barcode from that photo. Retake the picture with the label centered."
      );
    } finally {
      event.target.value = "";
    }
  }

  useEffect(() => {
    return () => {
      void stopLiveScanner();
      clearPreviewUrl();
    };
  }, []);

  const photoInput = (
    <input
      accept="image/*"
      capture="environment"
      className="scanner-photo-input"
      id={photoInputId}
      onChange={(event) => void handlePhotoSelected(event)}
      type="file"
    />
  );

  const scanBoxClassName = [
    "scan-box",
    "scanner-box",
    status === "scanning" ? "active" : "",
    status === "starting" ? "processing" : "",
    status === "error" ? "error" : "",
    status === "found" ? "found" : ""
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="scanner-field">
      <p className="scanner-build-label">Scanner build: {SCANNER_BUILD_LABEL}</p>

      {environment.insecureHttp ? (
        <p className="scanner-guidance warning">
          <strong>HTTP mode:</strong> live in-browser camera is blocked by Safari and Chrome on{" "}
          <strong>http://{environment.hostLabel}</strong>. Use{" "}
          <strong>Take Photo of Barcode</strong> below — it opens your phone camera app and does
          not need HTTPS.
        </p>
      ) : null}

      {environment.showSafariHint && !environment.insecureHttp ? (
        <p className="scanner-guidance">
          iPhone tip: live camera scanning is most reliable in <strong>Safari</strong>. Take Photo
          of Barcode also works in Chrome and Edge.
        </p>
      ) : null}

      <div className={scanBoxClassName}>
        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img alt="Captured barcode preview" className="scanner-preview" src={previewUrl} />
        ) : (
          <div className="scanner-region" id={scannerRegionId} />
        )}
        <span className="scanner-message">{message}</span>
      </div>

      {environment.insecureHttp ? (
        <div className="scanner-controls scanner-controls-primary">
          <label className="button scanner-photo-label" htmlFor={photoInputId}>
            {status === "starting" ? "Reading Photo..." : "Take Photo of Barcode"}
          </label>
          {photoInput}
        </div>
      ) : (
        <div className="scanner-controls">
          <button
            className="button"
            disabled={!environment.canUseLiveCamera && status !== "scanning"}
            onClick={() => void startLiveScanner()}
            type="button"
          >
            {status === "scanning" || status === "starting"
              ? "Restart Live Camera"
              : "Start Live Camera"}
          </button>
          <button className="button secondary" onClick={() => void stopLiveScanner()} type="button">
            Stop Camera
          </button>
          <label className="button secondary scanner-photo-label" htmlFor={photoInputId}>
            {status === "starting" ? "Reading Photo..." : "Take Photo of Barcode"}
          </label>
          {photoInput}
        </div>
      )}

      <div className="field">
        <label htmlFor="partNumber">Part number / barcode</label>
        <input
          autoComplete="off"
          id="partNumber"
          list="inventory-part-suggestions"
          name="partNumber"
          onChange={(event) => onPartNumberChange(normalizePartNumber(event.target.value))}
          placeholder="Scan or type part number"
          required
          value={partNumber}
        />
        <datalist id="inventory-part-suggestions">
          {suggestions.map((item) => (
            <option key={item.partNumber} value={item.partNumber}>
              {item.description ?? "Inventory part"} / Stock {item.quantityOnHand}
            </option>
          ))}
        </datalist>
      </div>
    </div>
  );
}
