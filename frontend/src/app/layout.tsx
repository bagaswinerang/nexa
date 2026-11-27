import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";
import Web3Provider from "@/components/layout/web3-provider";

const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
  display: "swap",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "Nexa | Live BNB/USDT Agent",
    template: "%s | Nexa",
  },
  description:
    "AI-powered BNB/USDT market intelligence with tBNB/tUSDT execution on BNB Smart Chain.",
  applicationName: "Nexa",
  keywords: [
    "DeFi",
    "BNB/USDT",
    "Binance market data",
    "BNB Smart Chain",
    "on-chain journal",
    "AI market analysis",
  ],
  authors: [{ name: "Nexa" }],
  creator: "Nexa",
  publisher: "Nexa",
  formatDetection: {
    telephone: false,
    address: false,
    email: false,
  },
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/favicon.png", type: "image/png" },
    ],
    apple: "/logo-icon.png",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Nexa",
    title: "Nexa | Live BNB/USDT Agent",
    description:
      "Live Binance BNB/USDT intelligence with tBNB/tUSDT execution on BNB Smart Chain.",
    images: [
      {
        url: "/logo-card.png",
        alt: "Nexa Live BNB/USDT Agent",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Nexa | Live BNB/USDT Agent",
    description:
      "Live BNB/USDT market intelligence and on-chain tBNB/tUSDT execution.",
    images: ["/logo-card.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export const viewport: Viewport = {
  themeColor: "#0B0C0D",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`dark ${sans.variable} ${mono.variable}`}>
      <body className="min-h-screen bg-canvas text-ink antialiased">
        <Web3Provider>{children}</Web3Provider>
      </body>
    </html>
  );
}


