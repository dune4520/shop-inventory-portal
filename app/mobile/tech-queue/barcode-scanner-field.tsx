"use client";

import { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader, type IScannerControls } from "@zxing/browser";

type InventorySuggestion = {
  description: string | null;
  partNumber: string;
  quantityOnHand: number;
};

type ScannerStatus = "idle" | "starting" | "scanning" | "found" | "error";

export function BarcodeScannerField({
  suggestions
}: {
  suggestions: InventorySuggestion[];
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const [partNumber, setPartNumber] = useState("");
  const [status, setStatus] = useState<ScannerStatus>("idle");
  const [message, setMessage] = useState(
    "Tap Start Camera to scan a barcode, or type the part number manually."
  );

  function stopScanner() {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setStatus((current) => (current === "found" ? "found" : "idle"));
  }

  async function startScanner() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("error");
      setMessage("Camera access is not available in this browser.");
      return;
    }

    if (!window.isSecureContext) {
      setStatus("error");
      setMessage("Camera scanning requires HTTPS or localhost.");
      return;
    }

    stopScanner();
    setStatus("starting");
    setMessage("Requesting camera permission...");

    const reader = new BrowserMultiFormatReader(undefined, {
      delayBetweenScanAttempts: 250,
      delayBetweenScanSuccess: 750
    });

    try {
      const controls = await reader.decodeFromConstraints(
        {
          audio: false,
          video: {
            facingMode: { ideal: "environment" },
            height: { ideal: 720 },
            width: { ideal: 1280 }
          }
        },
        videoRef.current ?? undefined,
        (result, error, scanControls) => {
          if (result) {
            const scannedText = result.getText().trim();
            setPartNumber(scannedText);
            setStatus("found");
            setMessage(`Scanned ${scannedText}. Review the form, then record the used part.`);
            scanControls.stop();
            controlsRef.current = null;
            return;
          }

          if (error && error.name !== "NotFoundException") {
            setStatus("scanning");
            setMessage("Camera is active. Hold the barcode steady inside the frame.");
          }
        }
      );

      controlsRef.current = controls;
      setStatus("scanning");
      setMessage("Camera is active. Hold the barcode steady inside the frame.");
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Unable to start camera scanner.");
    }
  }

  useEffect(() => {
    return () => {
      controlsRef.current?.stop();
    };
  }, []);

  return (
    <div className="scanner-field">
      <div className={`scan-box scanner-box ${status === "scanning" ? "active" : ""}`}>
        <video
          aria-label="Barcode camera preview"
          className="scanner-video"
          muted
          playsInline
          ref={videoRef}
        />
        <span>{message}</span>
      </div>

      <div className="scanner-controls">
        <button className="button" onClick={startScanner} type="button">
          {status === "scanning" || status === "starting" ? "Restart Camera" : "Start Camera"}
        </button>
        <button className="button secondary" onClick={stopScanner} type="button">
          Stop Camera
        </button>
      </div>

      <div className="field">
        <label htmlFor="partNumber">Part number / barcode</label>
        <input
          autoComplete="off"
          id="partNumber"
          list="inventory-part-suggestions"
          name="partNumber"
          onChange={(event) => setPartNumber(event.target.value)}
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
