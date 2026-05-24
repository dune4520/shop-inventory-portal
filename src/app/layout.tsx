import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Body Shop Inventory Portal",
  description:
    "EV collision shop inventory management, repair order tracking, and leaked profit dashboard",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
