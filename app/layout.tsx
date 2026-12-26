import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "latin-ext"], // latin-ext carries the ₹ sign
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: { default: "Joy Guru Portal", template: "%s | Joy Guru Portal" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#ebf8ff", colorScheme: "light" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={inter.variable}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
