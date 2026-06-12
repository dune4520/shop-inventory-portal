export type ScannerEnvironment = {
  canUseLiveCamera: boolean;
  hostLabel: string;
  insecureHttp: boolean;
  isIos: boolean;
  iosNonSafari: boolean;
  showSafariHint: boolean;
};

export function isIosDevice() {
  if (typeof navigator === "undefined") {
    return false;
  }

  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}

export function isIosNonSafari() {
  if (typeof navigator === "undefined" || !isIosDevice()) {
    return false;
  }

  return /CriOS|FxiOS|EdgiOS|OPiOS|mercury/i.test(navigator.userAgent);
}

export function getScannerEnvironment(): ScannerEnvironment {
  const insecureHttp =
    typeof window !== "undefined" &&
    window.location.protocol === "http:" &&
    !window.location.hostname.includes("localhost") &&
    window.location.hostname !== "127.0.0.1";

  const canUseLiveCamera =
    typeof window !== "undefined" &&
    window.isSecureContext &&
    Boolean(navigator.mediaDevices?.getUserMedia);

  const isIos = isIosDevice();

  return {
    canUseLiveCamera,
    hostLabel: typeof window !== "undefined" ? window.location.host : "this site",
    insecureHttp,
    isIos,
    iosNonSafari: isIosNonSafari(),
    showSafariHint: isIos && (isIosNonSafari() || insecureHttp)
  };
}

export function mapCameraError(error: unknown) {
  if (!(error instanceof Error)) {
    return "Unable to start the camera scanner.";
  }

  const name = error.name;
  const message = error.message;

  if (name === "NotAllowedError" || message.includes("Permission denied")) {
    return "Camera permission was denied. Allow camera access in browser settings, then try again.";
  }

  if (name === "NotFoundError") {
    return "No camera was found on this device.";
  }

  if (name === "NotReadableError" || message.includes("Could not start video source")) {
    return "The camera is busy or unavailable. Close other camera apps and try again.";
  }

  if (name === "OverconstrainedError") {
    return "This device could not use the requested camera settings. Try Scan from Photo instead.";
  }

  if (message.includes("not compatible")) {
    return "Live camera scanning is not supported in this browser here. Use Scan from Photo or Safari on iPhone.";
  }

  return message || "Unable to start the camera scanner.";
}

export function buildScannerGuidance(environment: ScannerEnvironment) {
  if (environment.insecureHttp) {
    return `You are on http://${environment.hostLabel}. Tap Take Photo of Barcode below — that opens your phone camera without HTTPS. Live in-browser camera needs https:// later.`;
  }

  if (environment.showSafariHint) {
    return "On iPhone, live camera scanning works most reliably in Safari. Take Photo of Barcode also works in Chrome and Edge.";
  }

  return "Tap Start Live Camera to scan in the browser, or use Take Photo of Barcode if the live camera fails.";
}
