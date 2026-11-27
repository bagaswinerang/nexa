"use client";

import { useMemo } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SimulationResult } from "@/lib/api";

const AXIS = { stroke: "#6E7177", fontSize: 11, tickLine: false, axisLine: false } as const;
const GRID = "#222428";
const BAND = "#1FA675";

/** Inverse standard normal CDF (Acklam), enough precision for chart bands. */
function normInv(p: number): number {
  const a = [-39.6968302866538, 220.946098424521, -275.928510446969, 138.357751867269, -30.6647980661472, 2.50662827745924];
  const b = [-54.4760987982241, 161.585836858041, -155.698979859887, 66.8013118877197, -13.2806815528857];
  const c = [-0.00778489400243029, -0.322396458041136, -2.40075827716184, -2.54973253934373, 4.37466414146497, 2.93816398269878];
  const d = [0.00778469570904146, 0.32246712907004, 2.445134137143, 3.75440866190742];
  const low = 0.02425;
  if (p < low) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > 1 - low) return -normInv(1 - p);
  const q = p - 0.5;
  const r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

function horizonYears(horizon: string) {
  const match = /^(\d+)(h|d)$/.exec(horizon);
  if (!match) return 1 / 365;
  const n = Number(match[1]);
  return match[2] === "h" ? n / (24 * 365) : n / 365;
}

const usd = (v: number) => `$${v.toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`;

/**
 * Fan chart: shaded 5–95 and 25–75 percentile bands of the GBM distribution
 * over time, the median, and the five sample paths the engine returns.
 */
export default function MonteCarloChart({ result }: { result: SimulationResult }) {
  const data = useMemo(() => {
    const steps = result.sample_paths[0]?.length ?? result.periods_simulated + 1;
    const T = horizonYears(result.horizon);
    const mu = result.annual_drift;
    const sigma = result.annual_volatility;
    const z5 = normInv(0.05);
    const z25 = normInv(0.25);
    const S0 = result.current_price;

    return Array.from({ length: steps }, (_, k) => {
      const t = (T * k) / Math.max(1, steps - 1);
      const m = (mu - 0.5 * sigma * sigma) * t;
      const s = sigma * Math.sqrt(t);
      const at = (z: number) => S0 * Math.exp(m + s * z);
      const point: Record<string, number | [number, number]> = {
        step: k,
        outer: [at(z5), at(-z5)],
        inner: [at(z25), at(-z25)],
        median: at(0),
      };
      result.sample_paths.forEach((path, i) => {
        point[`p${i}`] = path[k];
      });
      return point;
    });
  }, [result]);

  return (
    <div className="h-[340px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis
            dataKey="step"
            {...AXIS}
            tickFormatter={(v: number) => `${v}`}
            label={{ value: result.period_label || "steps", position: "insideBottomRight", offset: -2, fill: "#6E7177", fontSize: 11 }}
          />
          <YAxis
            {...AXIS}
            width={72}
            domain={["auto", "auto"]}
            tickFormatter={(v: number) => `$${v.toFixed(0)}`}
          />
          <Tooltip
            cursor={{ stroke: "#30333A" }}
            contentStyle={{
              background: "#17191B",
              border: "1px solid #30333A",
              borderRadius: 6,
              fontSize: 12,
              color: "#ECECE9",
            }}
            labelFormatter={(label: number) => `Step ${label}`}
            formatter={(value: number | [number, number], name: string) => {
              if (Array.isArray(value)) return [`${usd(value[0])} – ${usd(value[1])}`, name];
              return [usd(value), name];
            }}
          />
          <Area dataKey="outer" name="5–95%" stroke="none" fill={BAND} fillOpacity={0.1} isAnimationActive={false} />
          <Area dataKey="inner" name="25–75%" stroke="none" fill={BAND} fillOpacity={0.18} isAnimationActive={false} />
          {result.sample_paths.map((_, i) => (
            <Line
              key={i}
              dataKey={`p${i}`}
              name={`Sample ${i + 1}`}
              stroke="#A6A8AC"
              strokeOpacity={0.45}
              strokeWidth={1}
              dot={false}
              isAnimationActive={false}
            />
          ))}
          <Line dataKey="median" name="Median" stroke="#ECECE9" strokeWidth={1.75} dot={false} isAnimationActive={false} />
          <ReferenceLine y={result.current_price} stroke="#6E7177" strokeDasharray="3 3" />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Histogram of where the simulated price ends up. */
export function FinalPriceHistogram({ result }: { result: SimulationResult }) {
  const bins = useMemo(() => {
    const values = result.final_prices;
    if (!values?.length) return [];
    const min = Math.min(...values);
    const max = Math.max(...values);
    const count = 24;
    const width = (max - min) / count || 1;
    const buckets = Array.from({ length: count }, (_, i) => ({
      from: min + i * width,
      to: min + (i + 1) * width,
      mid: min + (i + 0.5) * width,
      n: 0,
    }));
    values.forEach((v) => {
      const idx = Math.min(count - 1, Math.floor((v - min) / width));
      buckets[idx].n += 1;
    });
    return buckets.map((b) => ({ ...b, share: (b.n / values.length) * 100 }));
  }, [result]);

  return (
    <div className="h-[200px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={bins} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap={1}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="mid" {...AXIS} tickFormatter={(v: number) => `$${v.toFixed(0)}`} minTickGap={24} />
          <YAxis {...AXIS} width={40} tickFormatter={(v: number) => `${v.toFixed(0)}%`} />
          <Tooltip
            cursor={{ fill: "#17191B" }}
            contentStyle={{ background: "#17191B", border: "1px solid #30333A", borderRadius: 6, fontSize: 12, color: "#ECECE9" }}
            labelFormatter={() => ""}
            formatter={(_v: number, _n: string, item: { payload?: { from: number; to: number; share: number } }) => {
              const p = item.payload!;
              return [`${p.share.toFixed(1)}% of paths`, `${usd(p.from)} – ${usd(p.to)}`];
            }}
          />
          <Bar dataKey="share" isAnimationActive={false}>
            {bins.map((b) => (
              <Cell key={b.mid} fill={b.mid >= result.current_price ? "#3CC48F" : "#F0646F"} fillOpacity={0.7} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
