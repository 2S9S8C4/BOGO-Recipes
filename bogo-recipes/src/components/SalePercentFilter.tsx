"use client";

import { useRouter, useSearchParams } from "next/navigation";

const PRESETS = [0, 25, 50, 75];

export function SalePercentFilter() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const current = Number(searchParams.get("minSalePercent") ?? "0");

  function setMin(value: number) {
    const params = new URLSearchParams(searchParams.toString());
    if (value === 0) {
      params.delete("minSalePercent");
    } else {
      params.set("minSalePercent", String(value));
    }
    router.push(`/?${params.toString()}`);
  }

  return (
    <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
      {PRESETS.map((preset) => (
        <button
          key={preset}
          onClick={() => setMin(preset)}
          style={{
            padding: "6px 14px",
            borderRadius: 999,
            border: "1px solid #d1d5db",
            background: current === preset ? "#16a34a" : "white",
            color: current === preset ? "white" : "#374151",
            cursor: "pointer",
          }}
        >
          {preset === 0 ? "Any" : `${preset}%+`}
        </button>
      ))}
    </div>
  );
}
