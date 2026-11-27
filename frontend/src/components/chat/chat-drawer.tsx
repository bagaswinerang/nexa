"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, Loader2, X } from "lucide-react";
import { useAccount } from "wagmi";
import { ApiError, sendChatMessage, type ChatMessage } from "@/lib/api";
import ChatMessages from "./chat-messages";
import { env } from "@/lib/env";
import { uiCopy } from "@/lib/i18n";
import { useLanguage } from "@/components/layout/language-provider";
import { useTr } from "@/components/ui/kit";
import { cn } from "@/lib/utils";

interface ChatDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

const MODELS = [
  { value: "gemini-3.8-flash", label: "Gemini 3.8 Flash" },
  { value: "gemini-3.7-flash", label: "Gemini 3.7 Flash" },
  { value: "gemini-3.6-flash", label: "Gemini 3.6 Flash" },
  { value: "gemini-3.5-flash", label: "Gemini 3.5 Flash" },
  { value: "gemini-3.1-flash-lite", label: "Gemini 3.1 Flash Lite" },
];

export default function ChatDrawer({ isOpen, onClose }: ChatDrawerProps) {
  const { language } = useLanguage();
  const copy = uiCopy[language];
  const tr = useTr();
  const { address } = useAccount();
  const effectiveWallet = (address || env.DEFAULT_DEV_WALLET || undefined)?.toLowerCase();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [selectedModel, setSelectedModel] = useState(MODELS[0].value);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const t = setTimeout(() => inputRef.current?.focus(), 50);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen, onClose]);

  // Grow the textarea with its content, up to a limit.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const send = async (text?: string) => {
    const userMessage = (text ?? input).trim();
    if (!userMessage || isLoading) return;
    setInput("");
    const history = messages;
    const next: ChatMessage[] = [...history, { role: "user", content: userMessage }];
    setMessages(next);
    setIsLoading(true);
    try {
      const response = await sendChatMessage(userMessage, history, effectiveWallet, isThinking, selectedModel);
      setMessages([
        ...next,
        { role: "model", content: response.reply, thought: response.thought, model_used: response.model_used || selectedModel },
      ]);
    } catch (error) {
      const message = error instanceof ApiError ? error.message : copy.chatUnavailable;
      setMessages([...next, { role: "model", content: message, error: true } as ChatMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <button
        type="button"
        aria-label={tr("Close assistant", "Tutup asisten")}
        tabIndex={-1}
        className="fixed inset-0 z-40 cursor-default bg-black/50 animate-fade-in"
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Nexa assistant"
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[440px] flex-col border-l border-line bg-panel animate-drawer-in"
      >
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
          <div>
            <div className="text-sm font-medium text-ink">{tr("Ask Nexa", "Tanya Nexa")}</div>
            <div className="text-xs text-ink-3">
              {tr("Prices, simulations and your trade history", "Harga, simulasi, dan riwayat trade Anda")}
            </div>
          </div>
          <div className="flex items-center gap-1">
            {messages.length > 0 && (
              <button type="button" className="btn-ghost btn-sm" onClick={() => setMessages([])} disabled={isLoading}>
                {tr("Clear", "Bersihkan")}
              </button>
            )}
            <button type="button" onClick={onClose} className="icon-btn" aria-label={tr("Close", "Tutup")}>
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <ChatMessages messages={messages} isLoading={isLoading} onSuggestion={(s) => void send(s)} />

        <div className="border-t border-line p-3">
          <div className="rounded-lg border border-line-strong bg-canvas focus-within:border-ink-3">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              placeholder={copy.chatPlaceholder}
              aria-label={tr("Message", "Pesan")}
              rows={1}
              className="block w-full resize-none bg-transparent px-3 pt-3 text-sm text-ink placeholder:text-ink-3 focus:outline-none"
              disabled={isLoading}
            />
            <div className="flex items-center justify-between gap-2 px-2 pb-2 pt-1">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-pressed={isThinking}
                  onClick={() => setIsThinking((v) => !v)}
                  title={copy.enableThinking}
                  className={cn(
                    "h-7 rounded px-2 text-xs transition-colors",
                    isThinking ? "bg-raised text-ink ring-1 ring-inset ring-line-strong" : "text-ink-3 hover:text-ink",
                  )}
                >
                  {tr("Show reasoning", "Tampilkan alasan")}
                </button>
                <select
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  aria-label={tr("Model", "Model")}
                  className="h-7 cursor-pointer rounded bg-transparent px-1.5 text-xs text-ink-3 hover:text-ink focus:outline-none"
                >
                  {MODELS.map((m) => (
                    <option key={m.value} value={m.value} className="bg-panel text-ink">
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => void send()}
                disabled={isLoading || !input.trim()}
                className="inline-flex h-7 w-7 items-center justify-center rounded bg-ink text-canvas transition-opacity disabled:opacity-30"
                aria-label={tr("Send", "Kirim")}
              >
                {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <p className="mt-2 px-1 text-2xs text-ink-3">
            {tr("Enter to send · Shift+Enter for a new line · Esc to close", "Enter kirim · Shift+Enter baris baru · Esc tutup")}
          </p>
        </div>
      </aside>
    </>
  );
}
