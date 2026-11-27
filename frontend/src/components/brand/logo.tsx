import Image from "next/image";

interface LogoProps {
  className?: string;
  size?: number;
  showWordmark?: boolean;
  /** @deprecated kept for older call sites; has no effect. */
  variant?: string;
}

export function NexaLettermark({ className = "", size = 24, showWordmark = false }: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <Image
        src="/logo-icon.png"
        alt={showWordmark ? "" : "Nexa"}
        width={size}
        height={size}
        className="shrink-0 object-contain"
        priority
      />
      {showWordmark && (
        <span className="text-[15px] font-semibold tracking-tight text-ink">Nexa</span>
      )}
    </span>
  );
}

export default NexaLettermark;
