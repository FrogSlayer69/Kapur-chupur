import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kapur Chupur — Wear your own story",
  description: "A modern clothing atelier, rooted in Bengal and made for everywhere.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}

