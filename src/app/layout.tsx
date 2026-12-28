import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import "@styles/globals.css";
import ConnectionBanner from "@components/ConnectionBanner";
import Header from "@components/Header";
import Toasts from "@components/Toasts";

const font = Hanken_Grotesk({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Smarthome",
  description: "Control the lights at home",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e6e8e6" },
    { media: "(prefers-color-scheme: dark)", color: "#131514" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body className={font.className}>
        <Header />
        <ConnectionBanner />
        <main className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6">{children}</main>
        <Toasts />
      </body>
    </html>
  );
}
