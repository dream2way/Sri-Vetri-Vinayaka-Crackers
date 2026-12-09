import type { Metadata } from "next";
import "./globals.css";
import { StoreProvider } from "@/context/StoreContext";
import { StoreShell } from "@/components/StoreShell";
import { FirebaseAnalytics } from "@/components/FirebaseAnalytics";

export const metadata: Metadata = {
  title: "SRIVETRIVINAYAKA CRACKERS | Sivakasi Green Crackers & Festive Store",
  description:
    "Shop 100% PESO-compliant Sivakasi fireworks, sparklers, flower pots, chakkars, fountains, and Diwali gift boxes. Direct showroom & bulk enquiry.",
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
