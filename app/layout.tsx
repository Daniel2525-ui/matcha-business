import type { Metadata } from "next";
import { Fraunces, Instrument_Sans } from "next/font/google";
import "./globals.css";
import { DemoProvider } from "@/lib/store";

const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"] });
const instrument = Instrument_Sans({ variable: "--font-instrument", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Matcha Co.",
  description: "Matcha whisked to order, wherever we pop up.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fraunces.variable} ${instrument.variable} antialiased`}>
      <body className="min-h-dvh"><DemoProvider>{children}</DemoProvider></body>
    </html>
  );
}
