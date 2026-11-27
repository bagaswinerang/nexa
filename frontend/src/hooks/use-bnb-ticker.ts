"use client";

import { useEffect, useState } from "react";

export interface BnbTicker {
  price: number;
  changePct: number;
  high: number;
  low: number;
  quoteVolume: number;
  updatedAt: Date;
}

const ENDPOINTS = [
  "https://api.binance.com/api/v3/ticker/24hr?symbol=BNBUSDT",
  // Public market-data mirror; works where api.binance.com is blocked by ISPs.
  "https://data-api.binance.vision/api/v3/ticker/24hr?symbol=BNBUSDT",
];

/** Live BNB/USDT 24h ticker straight from Binance, refreshed every 15s. */
export function useBnbTicker(refreshMs = 15_000) {
  const [ticker, setTicker] = useState<BnbTicker | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      for (const url of ENDPOINTS) {
        try {
          const response = await fetch(url, { cache: "no-store" });
          if (!response.ok) continue;
          const data = await response.json();
          if (cancelled) return;
          setTicker({
            price: Number(data.lastPrice),
            changePct: Number(data.priceChangePercent),
            high: Number(data.highPrice),
            low: Number(data.lowPrice),
            quoteVolume: Number(data.quoteVolume),
            updatedAt: new Date(),
          });
          setFailed(false);
          return;
        } catch {
          // try next endpoint
        }
      }
      if (!cancelled) setFailed(true);
    };

    void load();
    const id = window.setInterval(() => void load(), refreshMs);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [refreshMs]);

  return { ticker, failed };
}
