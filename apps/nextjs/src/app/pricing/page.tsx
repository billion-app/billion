import type { Metadata, Viewport } from "next";
import { Inter_Tight } from "next/font/google";

import { PricingPage } from "../_components/home/pricing-page";

/** Apple devices set the page in San Francisco; others get this. */
const homeSans = Inter_Tight({ subsets: ["latin"], variable: "--font-home" });

const title = "Billion pricing";
const description =
  "The Billion app is free. Local rule alerts for a business cost $79 a month for each location.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, siteName: "Billion" },
  icons: { icon: "/home/app-icon.png", apple: "/home/app-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#000000",
};

export default function Pricing() {
  return <PricingPage className={homeSans.variable} />;
}
