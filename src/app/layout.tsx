import type { Metadata } from "next";
import Link from "next/link";
import { Bricolage_Grotesque, Plus_Jakarta_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import Mascot from "@/components/mascot";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "MedSaver — Indian Medicine Price Scanner & Jan Aushadhi Index",
  description:
    "Search 246,064 Indian branded medicines and compare exact same-molecule PMBJP Jan Aushadhi generic prices per unit. Calculate monthly family savings.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${jakarta.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-[#070b09] text-[#edf5ef] selection:bg-[#6bff8e] selection:text-[#041209]">
        <header className="sticky top-0 z-40 border-b border-[#6bff8e]/15 bg-[#070b09]/90 backdrop-blur-md">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <Link
              href="/"
              className="group flex items-center gap-2.5 focus-visible:outline-none"
            >
              <Mascot size={30} />
              <div className="flex flex-col">
                <span className="font-display text-base font-extrabold uppercase leading-none tracking-tight text-[#edf5ef] group-hover:text-[#6bff8e] transition-colors">
                  MedSaver
                </span>
                <span className="font-mono-tech mt-0.5 hidden text-[10px] uppercase tracking-[0.14em] text-[#769282] sm:inline">
                  IN-PHARMA · PMBJP INDEX
                </span>
              </div>
            </Link>

            <nav aria-label="Primary" className="flex items-center gap-2 sm:gap-3">
              <Link
                href="/play"
                className="font-mono-tech whitespace-nowrap border border-[#6bff8e]/20 bg-[#0d1511] px-2.5 py-1.5 text-[10px] font-medium uppercase tracking-wider text-[#9bb5a5] transition hover:border-[#6bff8e]/50 hover:text-[#edf5ef] sm:px-3.5 sm:text-xs"
              >
                Molecule ID
              </Link>
              <Link
                href="/calculator"
                className="font-mono-tech whitespace-nowrap border border-[#6bff8e] bg-[#6bff8e] px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#041209] transition hover:bg-[#93ffad] sm:px-4 sm:text-xs"
              >
                My Medicines
              </Link>
            </nav>
          </div>
        </header>

        {children}

        <footer className="mt-16 border-t border-[#6bff8e]/15 bg-[#050806] px-4 py-8 sm:px-6">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-2xl">
              <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6bff8e]">
                MedSaver · Informational Price Index
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#769282]">
                MedSaver is informational only. Equivalent listings share the same active
                ingredient, strength, dosage form, and release type (sustained/extended release is
                never matched to immediate release). Reference MRPs come from the PMBJP Jan
                Aushadhi catalog and Indian Medicine Dataset and may vary by pharmacy or batch.
                Always consult your doctor or pharmacist before changing any medicine.
              </p>
            </div>
            <div className="font-mono-tech flex shrink-0 flex-col gap-1 text-[11px] text-[#769282] sm:text-right">
              <span>246,064 BRANDED SKUS</span>
              <span>2,439 PMBJP GENERICS</span>
              <span className="text-[#9bb5a5]">DATA: PMBI.CO.IN</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
