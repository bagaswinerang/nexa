"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";

/* ───────────────────────── i18n helper ───────────────────────── */

/** Inline bilingual copy: `tr("Deposit", "Setor")`. */
export function useTr() {
  const { language } = useLanguage();
  return (en: string, id: string) => (language === "id" ? id : en);
}

/* ───────────────────────── number formatting ───────────────────────── */

export function fmtUsd(value: number | null | undefined, digits = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const sign = value < 0 ? "−" : "";
  return `${sign}$${Math.abs(value).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

export function fmtSignedUsd(value: number | null | undefined, digits = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return `${value > 0 ? "+" : ""}${fmtUsd(value, digits)}`;
}

export function fmtPct(value: number | null | undefined, digits = 2, signed = true) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const sign = value > 0 && signed ? "+" : value < 0 ? "−" : "";
  return `${sign}${Math.abs(value).toFixed(digits)}%`;
}

export function fmtNum(value: number | null | undefined, digits = 4) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return value.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function shortHash(hash: string, head = 6, tail = 4) {
  if (!hash) return "";
  return `${hash.slice(0, head)}…${hash.slice(-tail)}`;
}

export function toneOf(value: number | null | undefined): Tone {
  if (value === null || value === undefined || value === 0) return "neutral";
  return value > 0 ? "up" : "down";
}

/* ───────────────────────── layout pieces ───────────────────────── */

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight text-ink">{title}</h1>
        {description && (
          <p className="mt-1 max-w-2xl text-sm text-ink-2">{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({
  title,
  meta,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title?: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("panel", className)}>
      {(title || actions) && (
        <header className="flex min-h-[44px] flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line px-4 py-2">
          <div className="flex min-w-0 items-baseline gap-2">
            {title && <h2 className="text-sm font-medium text-ink">{title}</h2>}
            {meta && <span className="truncate text-xs text-ink-3">{meta}</span>}
          </div>
          {actions && <div className="flex items-center gap-1">{actions}</div>}
        </header>
      )}
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

export type Tone = "neutral" | "up" | "down" | "warn" | "info" | "brand";

const toneText: Record<Tone, string> = {
  neutral: "text-ink",
  up: "text-up",
  down: "text-down",
  warn: "text-warn",
  info: "text-info",
  brand: "text-brand",
};

/** A labelled figure. Colour is reserved for the delta / signed values. */
export function Stat({
  label,
  value,
  unit,
  delta,
  deltaTone = "neutral",
  valueTone = "neutral",
  hint,
  size = "md",
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  unit?: string;
  delta?: React.ReactNode;
  deltaTone?: Tone;
  valueTone?: Tone;
  hint?: React.ReactNode;
  size?: "md" | "lg";
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="label">{label}</div>
      <div
        className={cn(
          "num mt-1 flex items-baseline gap-1.5 font-medium tracking-tight",
          size === "lg" ? "text-3xl" : "text-xl",
          toneText[valueTone],
        )}
      >
        <span className="truncate">{value}</span>
        {unit && <span className="text-xs font-normal text-ink-3">{unit}</span>}
      </div>
      {(delta || hint) && (
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 text-xs">
          {delta && <span className={cn("num", toneText[deltaTone])}>{delta}</span>}
          {hint && <span className="text-ink-3">{hint}</span>}
        </div>
      )}
    </div>
  );
}

/** Horizontal strip of stats separated by hairlines. */
export function StatRow({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "panel grid divide-y divide-line sm:divide-y-0 [&>*]:px-4 [&>*]:py-4",
        "sm:grid-cols-2 lg:grid-cols-4 lg:divide-x",
        className,
      )}
    >
      {children}
    </div>
  );
}

const badgeTone: Record<Tone, string> = {
  neutral: "bg-raised text-ink-2 ring-line-strong",
  up: "bg-up/10 text-up ring-up/25",
  down: "bg-down/10 text-down ring-down/25",
  warn: "bg-warn/10 text-warn ring-warn/25",
  info: "bg-info/10 text-info ring-info/25",
  brand: "bg-brand/10 text-brand ring-brand/25",
};

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: Tone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-2xs font-medium ring-1 ring-inset",
        badgeTone[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Small status dot + text. */
export function StatusDot({
  tone = "neutral",
  children,
  live = false,
}: {
  tone?: Tone;
  children: React.ReactNode;
  live?: boolean;
}) {
  const dot: Record<Tone, string> = {
    neutral: "bg-ink-3",
    up: "bg-up",
    down: "bg-down",
    warn: "bg-warn",
    info: "bg-info",
    brand: "bg-brand",
  };
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-ink-2">
      <span className="relative flex h-1.5 w-1.5">
        {live && (
          <span
            className={cn(
              "absolute inline-flex h-full w-full animate-ping rounded-full opacity-50",
              dot[tone],
            )}
          />
        )}
        <span className={cn("relative inline-flex h-1.5 w-1.5 rounded-full", dot[tone])} />
      </span>
      {children}
    </span>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = "md",
  label,
}: {
  options: { value: T; label: React.ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  size?: "sm" | "md";
  label?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex max-w-full overflow-x-auto rounded border border-line-strong bg-canvas p-0.5"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "num shrink-0 rounded-[4px] font-medium transition-colors",
              size === "sm" ? "h-6 px-2 text-xs" : "h-7 px-2.5 text-[13px]",
              active ? "bg-raised text-ink shadow-[inset_0_0_0_1px_#30333A]" : "text-ink-3 hover:text-ink",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-start gap-1 py-8", className)}>
      <div className="text-sm font-medium text-ink">{title}</div>
      {description && <p className="max-w-md text-sm text-ink-3">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function Callout({
  tone = "neutral",
  children,
  action,
}: {
  tone?: Tone;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  const bar: Record<Tone, string> = {
    neutral: "border-l-ink-3",
    up: "border-l-up",
    down: "border-l-down",
    warn: "border-l-warn",
    info: "border-l-info",
    brand: "border-l-brand",
  };
  return (
    <div
      role={tone === "down" ? "alert" : "status"}
      className={cn(
        "flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded border border-line border-l-2 bg-panel px-3 py-2.5 text-sm text-ink-2",
        bar[tone],
      )}
    >
      <div className="min-w-0">{children}</div>
      {action}
    </div>
  );
}

/* ───────────────────────── modal ───────────────────────── */

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  dismissable = true,
  width = "max-w-md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  dismissable?: boolean;
  width?: string;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const firstField = dialogRef.current?.querySelector<HTMLElement>(
      "input, select, textarea, button:not([data-close])",
    );
    firstField?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && dismissable) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [open, dismissable, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 animate-fade-in sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        className="absolute inset-0 cursor-default"
        onClick={() => dismissable && onClose()}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "relative w-full rounded-t-lg border border-line-strong bg-panel shadow-2xl shadow-black/60 sm:rounded-lg",
          width,
        )}
      >
        <div className="flex items-start justify-between gap-4 px-5 pt-5">
          <div>
            <h2 id={titleId} className="text-base font-semibold text-ink">
              {title}
            </h2>
            {description && <div className="mt-1 text-sm text-ink-2">{description}</div>}
          </div>
          <button
            type="button"
            data-close
            onClick={onClose}
            disabled={!dismissable}
            className="icon-btn -mr-2 -mt-1"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children && <div className="space-y-4 px-5 pt-4">{children}</div>}
        {footer && (
          <div className="mt-5 flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>
        )}
        {!footer && <div className="h-5" />}
      </div>
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
  htmlFor,
}: {
  label: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  htmlFor?: string;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-medium text-ink-2">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-xs text-ink-3">{hint}</p>}
    </div>
  );
}
