"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Loader2, Play } from "lucide-react";
import { useMonteCarlo } from "@/hooks/use-monte-carlo";
import {
  Callout,
  EmptyState,
  PageHeader,
  Panel,
  Segmented,
  Stat,
  StatRow,
  fmtPct,
  fmtUsd,
  toneOf,
  useTr,
} from "@/components/ui/kit";
import type { QuantHorizon } from "@/lib/api";
import { cn } from "@/lib/utils";

const ChartSkeleton = () => <div className="h-[340px] w-full animate-pulse rounded bg-raised/50" />;

// recharts is heavy; only load it once there is something to draw.
const MonteCarloChart = dynamic(() => import("@/components/dashboard/monte-carlo-chart"), {
  ssr: false,
  loading: ChartSkeleton,
});
const FinalPriceHistogram = dynamic(
  () => import("@/components/dashboard/monte-carlo-chart").then((m) => m.FinalPriceHistogram),
  { ssr: false, loading: () => <div className="h-[200px] w-full animate-pulse rounded bg-raised/50" /> },
);

const HORIZONS: QuantHorizon[] = ["1h", "2h", "4h", "6h", "8h", "12h", "24h"];
const SYMBOL = "BNBUSDT";

export default function QuantPage() {
  const tr = useTr();
  const [horizon, setHorizon] = useState<QuantHorizon>("24h");
  const { result, isLoading, error, simulate } = useMonteCarlo();

  const run = () => simulate(SYMBOL, horizon);
  const meanChange = result ? ((result.mean_price - result.current_price) / result.current_price) * 100 : null;

  const percentileLabel = (p: number) =>
    p <= 10
      ? tr("Bad case", "Kasus buruk")
      : p === 50
        ? tr("Median", "Median")
        : p >= 90
          ? tr("Good case", "Kasus baik")
          : p < 50
            ? tr("Below median", "Di bawah median")
            : tr("Above median", "Di atas median");

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Quant lab", "Lab kuant")}
        description={tr(
          "Simulate 3,000 BNB/USDT price paths with Geometric Brownian Motion, using drift and volatility estimated from Binance candles.",
          "Simulasikan 3.000 jalur harga BNB/USDT dengan Geometric Brownian Motion, memakai drift dan volatilitas dari candle Binance.",
        )}
      />

      <div className="panel flex flex-col gap-4 p-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-end gap-6">
          <div>
            <div className="label mb-1.5">{tr("Pair", "Pair")}</div>
            <div className="flex h-8 items-center text-sm font-medium">BNB / USDT</div>
          </div>
          <div>
            <div className="label mb-1.5">{tr("Horizon", "Horizon")}</div>
            <Segmented<QuantHorizon>
              label={tr("Forecast horizon", "Horizon prakiraan")}
              value={horizon}
              onChange={setHorizon}
              options={HORIZONS.map((h) => ({ value: h, label: h }))}
            />
          </div>
        </div>
        <button type="button" onClick={run} disabled={isLoading} className="btn-primary">
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-3.5 w-3.5 fill-current" />}
          {isLoading ? tr("Simulating…", "Mensimulasikan…") : tr("Run simulation", "Jalankan simulasi")}
        </button>
      </div>

      {error && (
        <Callout tone="down" action={<button className="btn-secondary btn-sm" onClick={run}>{tr("Retry", "Coba lagi")}</button>}>
          <span className="font-medium text-ink">{tr("Simulation failed.", "Simulasi gagal.")}</span> {error}
        </Callout>
      )}

      {!result && !isLoading && !error && (
        <div className="panel px-4">
          <EmptyState
            title={tr("No simulation yet", "Belum ada simulasi")}
            description={tr(
              "Pick a horizon and run it. The engine fetches recent candles, estimates drift and volatility, and returns the distribution of outcomes. It takes a few seconds.",
              "Pilih horizon lalu jalankan. Engine mengambil candle terbaru, menghitung drift dan volatilitas, lalu mengembalikan distribusi hasil. Butuh beberapa detik.",
            )}
          />
        </div>
      )}

      {isLoading && !result && (
        <div className="space-y-6">
          <div className="panel h-[88px] animate-pulse" />
          <div className="panel p-4">
            <ChartSkeleton />
          </div>
        </div>
      )}

      {result && (
        <div className={cn("space-y-6 transition-opacity", isLoading && "opacity-50")}>
          <StatRow>
            <Stat label={tr("Spot price", "Harga spot")} value={fmtUsd(result.current_price)} hint="Binance" />
            <Stat
              label={tr(`Expected in ${result.horizon}`, `Ekspektasi ${result.horizon}`)}
              value={fmtUsd(result.mean_price)}
              delta={fmtPct(meanChange)}
              deltaTone={toneOf(meanChange)}
              hint={`${tr("median", "median")} ${fmtUsd(result.median_price)}`}
            />
            <Stat
              label={tr("Chance it ends higher", "Peluang ditutup lebih tinggi")}
              value={`${(result.prob_above_current * 100).toFixed(1)}%`}
              hint={`${tr("of", "dari")} ${result.num_simulations.toLocaleString()} ${tr("paths", "jalur")}`}
            />
            <Stat
              label={tr("Annualised volatility", "Volatilitas tahunan")}
              value={`${(result.annual_volatility * 100).toFixed(1)}%`}
              hint={`${tr("drift", "drift")} ${fmtPct(result.annual_drift * 100, 1)}`}
            />
          </StatRow>

          <Panel
            title={tr("Price paths", "Jalur harga")}
            meta={result.period_label}
            actions={
              <div className="hidden items-center gap-4 text-xs text-ink-3 sm:flex">
                <Legend swatch="h-[2px] w-4 bg-ink" label={tr("Median", "Median")} />
                <Legend swatch="h-2.5 w-4 bg-brand/30" label="25–75%" />
                <Legend swatch="h-2.5 w-4 bg-brand/10" label="5–95%" />
                <Legend swatch="h-px w-4 bg-ink-2/60" label={tr("Sample paths", "Contoh jalur")} />
                <Legend swatch="w-4 border-t border-dashed border-ink-3" label={tr("Spot", "Spot")} />
              </div>
            }
          >
            <MonteCarloChart result={result} />
          </Panel>

          <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <Panel
              title={tr("Where price ends up", "Di mana harga berakhir")}
              meta={tr("share of paths per price bucket", "porsi jalur per rentang harga")}
            >
              <FinalPriceHistogram result={result} />
              <dl className="mt-4 grid grid-cols-3 gap-4 border-t border-line pt-4">
                <div>
                  <dt className="label">{tr("Up > 10%", "Naik > 10%")}</dt>
                  <dd className="num mt-0.5 text-sm text-up">{(result.prob_above_10pct * 100).toFixed(1)}%</dd>
                </div>
                <div>
                  <dt className="label">{tr("Ends higher", "Ditutup naik")}</dt>
                  <dd className="num mt-0.5 text-sm text-ink">{(result.prob_above_current * 100).toFixed(1)}%</dd>
                </div>
                <div>
                  <dt className="label">{tr("Down > 10%", "Turun > 10%")}</dt>
                  <dd className="num mt-0.5 text-sm text-down">{(result.prob_below_10pct * 100).toFixed(1)}%</dd>
                </div>
              </dl>
            </Panel>

            <Panel title={tr("Percentiles", "Persentil")} meta={tr("final price", "harga akhir")} bodyClassName="p-0">
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="pl-4">P</th>
                    <th>{tr("Reading", "Arti")}</th>
                    <th className="text-right">{tr("Price", "Harga")}</th>
                    <th className="pr-4 text-right">{tr("vs spot", "vs spot")}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.percentiles.map((p) => {
                    const change = ((p.price - result.current_price) / result.current_price) * 100;
                    return (
                      <tr key={p.percentile} className={p.percentile === 50 ? "font-medium" : undefined}>
                        <td className="num pl-4 text-ink-2">P{p.percentile}</td>
                        <td className="text-ink-2">{percentileLabel(p.percentile)}</td>
                        <td className="num text-right text-ink">{fmtUsd(p.price)}</td>
                        <td className={cn("num pr-4 text-right", change >= 0 ? "text-up" : "text-down")}>
                          {fmtPct(change)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Panel>
          </div>

          <p className="text-xs leading-relaxed text-ink-3">
            {tr(
              "GBM assumes log-normal returns with constant drift and volatility. Real markets have fat tails and regime changes, so treat the bands as a baseline, not a forecast.",
              "GBM mengasumsikan return log-normal dengan drift dan volatilitas konstan. Pasar nyata punya ekor tebal dan perubahan rezim, jadi anggap pita ini sebagai acuan dasar, bukan ramalan.",
            )}
          </p>
        </div>
      )}
    </div>
  );
}

function Legend({ swatch, label }: { swatch: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("inline-block", swatch)} />
      {label}
    </span>
  );
}
