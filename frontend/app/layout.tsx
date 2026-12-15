import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", axes: ["opsz"] });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono-source" });

export const metadata: Metadata = {
  title: "Goldy's Data Platform",
  description: "Operational data reconciliation for Goldy's",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en-AU" className={`${inter.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
