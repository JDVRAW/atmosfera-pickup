import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/shell";

export const metadata: Metadata = {
  title: { default: "ATMOSFÉRA Café", template: "%s — ATMOSFÉRA" },
  description: "Your daily ritual, made with intention. Order ahead for pickup, shop the collection and join the ATMOSFÉRA Club.",
  applicationName: "ATMOSFÉRA",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "ATMOSFÉRA", statusBarStyle: "default" },
  icons: { icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", sizes: "192x192" }], apple: "/icons/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#F3F2EC",
};

/** Applies the saved theme before first paint to avoid a flash. */
const themeScript = `try{var s=JSON.parse(localStorage.getItem("atmosfera")||"{}").state||{};var t=s.theme||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";if(s.locale)document.documentElement.lang=s.locale}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
