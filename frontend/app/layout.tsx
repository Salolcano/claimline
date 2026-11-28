import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";

import "./globals.css";
import { Frame } from "@/components/frame";

// Read off disk, not fetched from a font CDN while the site builds.
const sans = localFont({ src: "./fonts/schibsted-grotesk-variable.woff2", weight: "400 800", style: "normal", variable: "--font-sans-ui", display: "swap" });
const mono = localFont({ src: "./fonts/azeret-mono-variable.woff2", weight: "400 500", style: "normal", variable: "--font-mono-data", display: "swap" });

export const metadata: Metadata = {
  title: "Claimline | Verifiable milestone payouts",
  description: "Fund a bounty. Builders prove each milestone with public pages. GenLayer validators read the proof, and the contract pays out by rules fixed in advance.",
};
export const viewport: Viewport = { themeColor: "#080a09", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body><Frame>{children}</Frame></body>
    </html>
  );
}
