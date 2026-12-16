"use client";
import QRCode from "qrcode";
import { useMemo } from "react";

/** Crisp SVG QR code in the current ink colour. */
export function QR({ value, size = 180, label }: { value: string; size?: number; label: string }) {
  const { path, count } = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: "M" });
    const n = qr.modules.size;
    let d = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.modules.get(x, y)) d += `M${x} ${y}h1v1h-1z`;
    return { path: d, count: n };
  }, [value]);
  return (
    <svg role="img" aria-label={label} width={size} height={size} viewBox={`-2 -2 ${count + 4} ${count + 4}`} shapeRendering="crispEdges" className="rounded-[var(--radius-sm)] bg-[#FAF9F6]">
      <path d={path} fill="#1F2321" />
    </svg>
  );
}
