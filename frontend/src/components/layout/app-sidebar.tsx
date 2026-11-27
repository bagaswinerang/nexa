"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, BookText, LayoutGrid, LineChart, Radio, X } from "lucide-react";
import { cn } from "@/lib/utils";
import NexaLettermark from "@/components/brand/logo";
import LanguageSelector from "@/components/layout/language-selector";
import { useTr } from "@/components/ui/kit";

interface AppSidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export default function AppSidebar({ isOpen = false, onClose }: AppSidebarProps) {
  const pathname = usePathname();
  const tr = useTr();

  const navItems = [
    { href: "/dashboard", label: tr("Overview", "Ringkasan"), icon: LayoutGrid },
    { href: "/dashboard/live-agent", label: tr("Live agent", "Agen live"), icon: Radio },
    { href: "/dashboard/finance", label: tr("Journal", "Jurnal"), icon: BookText },
    { href: "/dashboard/quant", label: tr("Quant lab", "Lab kuant"), icon: LineChart },
  ];

  // Close the mobile drawer whenever the route changes.
  useEffect(() => {
    if (isOpen) onClose?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <>
      {isOpen && (
        <button
          type="button"
          aria-label={tr("Close menu", "Tutup menu")}
          className="fixed inset-0 z-40 bg-black/60 md:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-60 flex-col border-r border-line bg-canvas transition-transform duration-200",
          "md:static md:translate-x-0",
          isOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/dashboard" aria-label="Nexa">
            <NexaLettermark size={22} showWordmark />
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="icon-btn md:hidden"
            aria-label={tr("Close menu", "Tutup menu")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 px-2 py-2" aria-label="Dashboard">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-8 items-center gap-2.5 rounded px-2.5 text-sm transition-colors",
                  active ? "bg-raised text-ink" : "text-ink-2 hover:bg-raised/60 hover:text-ink",
                )}
              >
                <item.icon className={cn("h-4 w-4 shrink-0", active ? "text-ink" : "text-ink-3")} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-line p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-ink-3">{tr("Network", "Jaringan")}</span>
            <span className="text-xs text-ink-2">BSC Testnet · 97</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-ink-3">{tr("Language", "Bahasa")}</span>
            <LanguageSelector />
          </div>
          <Link
            href="/"
            className="flex items-center gap-1.5 pt-1 text-xs text-ink-3 transition-colors hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {tr("Back to site", "Kembali ke situs")}
          </Link>
        </div>
      </aside>
    </>
  );
}
