import type { Metadata } from "next";
import "./globals.css";
import { StoreProvider } from "@/context/StoreContext";
import { StoreShell } from "@/components/StoreShell";
import { FirebaseAnalytics } from "@/components/FirebaseAnalytics";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.srivetrivinayakacrackers.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "SRIVETRIVINAYAKA CRACKERS | Sivakasi Green Crackers & Festive Store",
  description:
    "Shop 100% PESO-compliant Sivakasi fireworks, sparklers, flower pots, chakkars, fountains, and Diwali gift boxes. Direct showroom & bulk enquiry.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "SRIVETRIVINAYAKA CRACKERS | Sivakasi Green Crackers & Festive Store",
    description:
      "Shop 100% PESO-compliant Sivakasi fireworks, sparklers, flower pots, chakkars, fountains, and Diwali gift boxes.",
    url: SITE_URL,
    siteName: "Sri Vetri Vinayaka Crackers",
    locale: "en_IN",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <FirebaseAnalytics />
        <StoreProvider>
          <StoreShell>{children}</StoreShell>
        </StoreProvider>
      </body>
    </html>
  );
}
