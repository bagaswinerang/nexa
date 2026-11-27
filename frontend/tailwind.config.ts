import type { Config } from "tailwindcss";

/**
 * Nexa design tokens.
 *
 * Rules the palette is built around:
 * - Surfaces are warm neutral greys, not blue-black.
 * - `brand` (the logo green) is for the logo and the single primary action
 *   on a screen. It is not a decoration colour.
 * - `up` / `down` only ever describe a number going up or down.
 * - `warn` is for things that need attention (agent paused, missing config).
 */
const config: Config = {
  content: ["./src/app/**/*.{ts,tsx}", "./src/components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#0B0C0D",
        panel: "#111214",
        raised: "#17191B",
        line: "#222428",
        "line-strong": "#30333A",
        ink: {
          DEFAULT: "#ECECE9",
          2: "#A6A8AC",
          3: "#6E7177",
        },
        brand: {
          DEFAULT: "#1FA675",
          hover: "#25BC86",
          ink: "#04140E",
        },
        up: "#3CC48F",
        down: "#F0646F",
        warn: "#E2A93B",
        info: "#7AA7F0",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      fontSize: {
        "2xs": ["0.6875rem", { lineHeight: "1rem" }],
      },
      borderRadius: {
        DEFAULT: "6px",
        md: "6px",
        lg: "8px",
        xl: "10px",
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "drawer-in": {
          from: { transform: "translateX(16px)", opacity: "0" },
          to: { transform: "translateX(0)", opacity: "1" },
        },
      },
      animation: {
        "fade-in": "fade-in 160ms ease-out",
        "drawer-in": "drawer-in 200ms ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
