import "./globals.css";
import type { Metadata } from "next";
import { Providers } from "@/components/ui";

export const metadata: Metadata = { title: "DataSentinel", description: "Data & ML monitoring platform" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body className="min-h-screen antialiased"><Providers>{children}</Providers></body></html>);
}
