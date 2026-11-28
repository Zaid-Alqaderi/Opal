import type { Metadata } from "next";
import { OpalProvider } from "@/context/OpalContext";
import "./globals.css";

export const metadata: Metadata = {
  title: "OPAL أوبال | More Than A Collection",
  description:
    "Curated luxury timepieces, signature perfumes, fine leather wallets, and bespoke gifting.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" dir="ltr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Cormorant+Garamond:wght@400;500;600;700&family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&family=Plus+Jakarta+Sans:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased selection:bg-[#0E5B63] selection:text-[#F7F5EF]">
        <OpalProvider>{children}</OpalProvider>
      </body>
    </html>
  );
}
