import type { Metadata } from "next";
import "./globals.css";
import PublicHelpWidget from "@/components/public-help-widget";

export const metadata: Metadata = {
  title: "INVEFINA AI — Your money, made clearer",
  description: "An intelligent financial companion for budgeting, saving, debt planning and financial education.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}<PublicHelpWidget /></body></html>;
}
