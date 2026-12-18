import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Providers } from "@/components/ui";

export const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://datasentinel-psi.vercel.app";
const TITLE = "DataSentinel: data and ML monitoring that explains what broke";
const DESC = "Open-source monitoring for data pipelines and ML models. Detects schema changes, null spikes, volume drops, drift and stale data at ingestion, then explains each incident using only measured evidence.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: TITLE, template: "%s | DataSentinel" },
  description: DESC,
  keywords: ["data monitoring", "data observability", "ML monitoring", "data drift", "PSI", "anomaly detection", "FastAPI", "Next.js", "data quality"],
  authors: [{ name: "Muskan", url: "https://github.com/Muskan136" }],
  alternates: { canonical: "/" },
  openGraph: { title: TITLE, description: DESC, url: SITE, siteName: "DataSentinel", type: "website" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC },
  verification: process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION ? { google: process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION } : undefined,
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#2457d6" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body className="min-h-screen antialiased"><Providers>{children}</Providers></body></html>);
}
