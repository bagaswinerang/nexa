"use client";

import { useLanguage } from "@/components/layout/language-provider";
import { cn } from "@/lib/utils";

const OPTIONS = [
  { value: "en", label: "EN", name: "English" },
  { value: "id", label: "ID", name: "Bahasa Indonesia" },
] as const;

export default function LanguageSelector({ className = "" }: { className?: string }) {
  const { language, setLanguage } = useLanguage();

  return (
    <div
      role="radiogroup"
      aria-label="Language"
      className={cn("inline-flex h-8 items-center rounded border border-line-strong p-0.5", className)}
    >
      {OPTIONS.map((option) => {
        const active = language === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            title={option.name}
            onClick={() => setLanguage(option.value)}
            className={cn(
              "h-full rounded-[4px] px-2 text-xs font-medium transition-colors",
              active ? "bg-raised text-ink" : "text-ink-3 hover:text-ink",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
