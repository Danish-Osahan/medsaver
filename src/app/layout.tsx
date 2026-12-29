import type { Metadata } from "next";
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
  title: "MedSaver — Stop overpaying for medicine",
  description:
    "Search any branded drug and see the identical generic, the government ceiling price, and how much you save.",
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
      <body className="min-h-full flex flex-col bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-4">
          <a href="/" className="mascot-link flex items-center gap-2.5 font-extrabold tracking-tight">
            <Mascot size={36} />
            MedSaver
          </a>
          <a href="/play" className="rounded-full border border-slate-200 px-4 py-1.5 text-sm font-semibold text-slate-600 transition hover:border-emerald-400 hover:text-emerald-700 dark:border-slate-700 dark:text-slate-300 dark:hover:text-emerald-400">
            🧪 Play
          </a>
        </header>
        {children}
      </body>
    </html>
  );
}
