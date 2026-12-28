import type { Metadata, Viewport } from "next";
import { M_PLUS_Rounded_1c } from "next/font/google";
import type { ReactNode } from "react";
import "@styles/globals.css";
import ConnectionBanner from "@components/ConnectionBanner";
import Header from "@components/Header";
import Toasts from "@components/Toasts";

const font = M_PLUS_Rounded_1c({ subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: "Smarthome",
  description: "Control the lights at home",
};

export const viewport: Viewport = {
  themeColor: "#10272f",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body className={font.className}>
        <Header />
        <ConnectionBanner />
        <main className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6">{children}</main>
        <Toasts />
      </body>
    </html>
  );
}
