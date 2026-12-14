import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { RoleProvider } from "@/lib/role";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ProofSLA — Performance promises, backed by money",
  description:
    "Enterprise commercial trust infrastructure. Upfront funded Fiber hold invoices on CKB testnet with evidence-gated breach settlement.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className={`${inter.className} antialiased`}>
        <RoleProvider>{children}</RoleProvider>
      </body>
    </html>
  );
}