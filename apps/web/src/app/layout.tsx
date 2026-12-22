import type { Metadata, Viewport } from "next";
import { Wix_Madefor_Display, Instrument_Sans, Noto_Sans_Devanagari, Red_Hat_Mono } from "next/font/google";
import "./globals.css";

const wixDisplay = Wix_Madefor_Display({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-display",
});

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
});

const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-devanagari",
});

const redHatMono = Red_Hat_Mono({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "Smart Shetkari · KrishiWindow AI 2.0",
  description: "Field-ready decision-support system for Dhule, Jalgaon, and Nashik farmers",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#556B2F",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${wixDisplay.variable} ${instrumentSans.variable} ${notoDevanagari.variable} ${redHatMono.variable}`}
    >
      <body className="min-h-screen bg-surface text-on-surface font-sans antialiased">{children}</body>
    </html>
  );
}
