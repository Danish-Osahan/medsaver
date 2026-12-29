import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Mascot from "@/components/mascot";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MedSaver — Compare Indian Medicine Prices & Jan Aushadhi Generics",
  description:
    "Search 246,000+ Indian branded medicines and compare same-molecule Jan Aushadhi (PMBJP) generic prices per unit. Calculate your family's monthly savings.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4">
          <Link
            href="/"
            className="mascot-link flex items-center gap-2 font-extrabold tracking-tight text-slate-900 dark:text-white"
          >
            <Mascot size={34} />
            <span>MedSaver</span>
          </Link>
          <nav aria-label="Primary" className="flex items-center gap-2">
            <Link
              href="/calculator"
              className="rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700 sm:px-4 sm:text-sm"
            >
              My Medicines
            </Link>
            <Link
              href="/play"
              className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-emerald-400 hover:text-emerald-700 sm:px-4 sm:text-sm dark:border-slate-700 dark:text-slate-300 dark:hover:text-emerald-400"
            >
              🧪 Play
            </Link>
          </nav>
        </header>
        {children}
        <footer className="mt-12 border-t border-slate-200 bg-slate-50/70 px-5 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
          <p className="mx-auto max-w-3xl">
            MedSaver is informational only. Equivalent listings share the same active ingredient,
            strength, dosage form, and release type. Always consult your doctor or pharmacist before
            changing any medicine.
          </p>
        </footer>
      </body>
    </html>
  );
}
