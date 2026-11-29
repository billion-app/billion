import type { Metadata, Viewport } from "next";
import { Inter_Tight } from "next/font/google";
import QRCode from "qrcode";

import { HomePage } from "./_components/home/home-page";
import { APP_STORE_URL } from "./_lib/app-store";

/** Apple devices set the page in San Francisco; others get this. */
const homeSans = Inter_Tight({ subsets: ["latin"], variable: "--font-home" });

const title = "Billion: Government, in plain English";
const description =
  "See what leaders are deciding, and what it could change for you.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, siteName: "Billion" },
  icons: { icon: "/home/app-icon.png", apple: "/home/app-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#000000",
};

export default async function LandingPage() {
  const svg = await QRCode.toString(APP_STORE_URL, {
    type: "svg",
    margin: 0,
  });
  return (
    <HomePage
      className={homeSans.variable}
      qr={`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`}
    />
  );
}
