import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Guard } from "@/components/site/guard";
import { Cursor } from "@/components/site/cursor";
import { Header } from "@/components/site/header";
import { NavigationProvider } from "@/components/site/navigation";
import { site, siteUrl } from "@/content/site";
import { SurfaceStage } from "@/surface/surface-stage";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: site.title, template: "%s | Rachit Singh" },
  description: site.description,
  authors: [{ name: site.name, url: site.github }],
  openGraph: { type: "website", siteName: site.name, title: site.title, description: site.description, images: [{ url: "/og.png", width: 1200, height: 630, alt: "Rachit Singh. The name stands in a dark, moving liquid that reflects it." }] },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: "#030508",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${mono.variable}`}>
      <body>
        <a href="#main" className="skip-link">Skip to content</a>
        <NavigationProvider>
          <Header />
          <Guard><SurfaceStage /></Guard>
          {children}
          <Guard><Cursor /></Guard>
        </NavigationProvider>
      </body>
    </html>
  );
}
