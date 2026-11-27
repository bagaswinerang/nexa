"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, MessageSquare } from "lucide-react";
import AppSidebar from "@/components/layout/app-sidebar";
import ChatDrawer from "@/components/chat/chat-drawer";
import ConnectWallet from "@/components/layout/connect-wallet";
import NexaLettermark from "@/components/brand/logo";
import { useTr } from "@/components/ui/kit";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const tr = useTr();

  // "/" opens the assistant from anywhere that isn't a text field.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const typing = /input|textarea|select/i.test(target.tagName) || target.isContentEditable;
      if (event.key === "/" && !typing && !isChatOpen) {
        event.preventDefault();
        setIsChatOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isChatOpen]);

  return (
    <div className="flex h-screen overflow-hidden bg-canvas">
      <AppSidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line px-4 sm:px-6">
          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="icon-btn -ml-2"
              aria-label={tr("Open menu", "Buka menu")}
            >
              <Menu className="h-4 w-4" />
            </button>
            <Link href="/dashboard" aria-label="Nexa">
              <NexaLettermark size={20} />
            </Link>
          </div>
          <div className="hidden md:block" />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsChatOpen(true)}
              className="btn-secondary btn-sm"
              aria-keyshortcuts="/"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{tr("Ask Nexa", "Tanya Nexa")}</span>
              <kbd className="ml-1 hidden rounded border border-line-strong px-1 font-mono text-2xs text-ink-3 lg:inline">
                /
              </kbd>
            </button>
            <ConnectWallet />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</div>
        </main>
      </div>

      <ChatDrawer isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} />
    </div>
  );
}
