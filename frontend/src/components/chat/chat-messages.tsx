import { useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import type { ChatMessage } from "@/lib/api";
import { uiCopy } from "@/lib/i18n";
import { useLanguage } from "@/components/layout/language-provider";
import { cn } from "@/lib/utils";

interface ChatMessagesProps {
  messages: ChatMessage[];
  isLoading: boolean;
  onSuggestion: (text: string) => void;
}

const markdown = {
  p: ({ children }: { children?: React.ReactNode }) => <p className="mb-2 last:mb-0">{children}</p>,
  ul: ({ children }: { children?: React.ReactNode }) => <ul className="mb-2 list-disc space-y-1 pl-4">{children}</ul>,
  ol: ({ children }: { children?: React.ReactNode }) => <ol className="mb-2 list-decimal space-y-1 pl-4">{children}</ol>,
  strong: ({ children }: { children?: React.ReactNode }) => <strong className="font-semibold text-ink">{children}</strong>,
  a: ({ children, href }: { children?: React.ReactNode; href?: string }) => (
    <a href={href} target="_blank" rel="noreferrer" className="underline decoration-ink-3 underline-offset-2 hover:decoration-ink">
      {children}
    </a>
  ),
  code: ({ children }: { children?: React.ReactNode }) => (
    <code className="rounded bg-raised px-1 py-0.5 font-mono text-[12px] text-ink">{children}</code>
  ),
  table: ({ children }: { children?: React.ReactNode }) => (
    <div className="mb-2 overflow-x-auto">
      <table className="w-full text-left text-xs">{children}</table>
    </div>
  ),
  th: ({ children }: { children?: React.ReactNode }) => <th className="border-b border-line py-1 pr-3 font-medium text-ink-2">{children}</th>,
  td: ({ children }: { children?: React.ReactNode }) => <td className="num border-b border-line/60 py-1 pr-3">{children}</td>,
};

export default function ChatMessages({ messages, isLoading, onSuggestion }: ChatMessagesProps) {
  const { language } = useLanguage();
  const copy = uiCopy[language];
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isLoading]);

  if (messages.length === 0 && !isLoading) {
    return (
      <div className="flex flex-1 flex-col justify-end overflow-y-auto px-4 pb-4">
        <p className="mb-4 text-sm leading-relaxed text-ink-2">{copy.chatIntro}</p>
        <div className="space-y-1.5">
          {copy.suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => onSuggestion(suggestion)}
              className="block w-full rounded border border-line px-3 py-2 text-left text-sm text-ink-2 transition-colors hover:border-line-strong hover:bg-raised hover:text-ink"
            >
              {suggestion}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4" aria-live="polite">
      {messages.map((msg, i) =>
        msg.role === "user" ? (
          <div key={i} className="flex justify-end">
            <div className="max-w-[85%] whitespace-pre-wrap rounded-lg bg-raised px-3 py-2 text-sm text-ink">{msg.content}</div>
          </div>
        ) : (
          <div key={i} className="text-sm leading-relaxed text-ink-2">
            {msg.thought && (
              <details className="mb-2 rounded border border-line">
                <summary className="cursor-pointer select-none px-2.5 py-1.5 text-xs text-ink-3 hover:text-ink">
                  {copy.thoughtProcess}
                </summary>
                <div className="border-t border-line px-2.5 py-2 text-xs leading-relaxed text-ink-3">
                  <ReactMarkdown>{msg.thought}</ReactMarkdown>
                </div>
              </details>
            )}
            <div className={cn("break-words", (msg as ChatMessage & { error?: boolean }).error ? "text-down" : "text-ink")}>
              <ReactMarkdown components={markdown}>{msg.content}</ReactMarkdown>
            </div>
            {msg.model_used && <div className="mt-1.5 text-2xs text-ink-3">{msg.model_used}</div>}
          </div>
        ),
      )}

      {isLoading && (
        <div className="flex items-center gap-1 py-1" aria-label="Thinking">
          {[0, 150, 300].map((delay) => (
            <span
              key={delay}
              className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink-3"
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
