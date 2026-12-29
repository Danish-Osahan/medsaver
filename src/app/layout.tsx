import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Bricolage_Grotesque, Plus_Jakarta_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import Mascot from "@/components/mascot";
import HeaderControls from "@/components/header-controls";
import ReticleCursor from "@/components/reticle-cursor";
import AnalyticsBeacon from "@/components/analytics-beacon";
import FooterLiveCounter from "@/components/footer-live-counter";
import { SITE_NAME, SITE_URL } from "@/lib/site";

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

const DEFAULT_TITLE = "MedSaver — Indian medicine prices vs Jan Aushadhi generics";
const DEFAULT_DESCRIPTION =
  "Search 246,064 Indian branded medicines and compare the same-salt PMBJP Jan Aushadhi generic price per unit. Estimate your yearly savings.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: "%s | MedSaver",
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_IN",
    url: "/",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
};

export const viewport: Viewport = {
  themeColor: "#070B09",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={bricolage.variable + " " + jakarta.variable + " " + plexMono.variable + " h-full antialiased"}
    >
      <body className="flex min-h-full flex-col bg-[var(--bg-void)] text-[var(--ink-primary)] selection:bg-[var(--phosphor)] selection:text-[var(--phosphor-ink)]">
        <ReticleCursor />
        <AnalyticsBeacon />
        <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-void)]/95">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
            <Link
              href="/"
              className="group flex items-center gap-2.5 focus-visible:outline-none"
            >
              <Mascot size={30} />
              <div className="flex flex-col">
                <span className="font-display text-base font-extrabold uppercase leading-none tracking-tight text-[var(--ink-primary)] transition-colors group-hover:text-[var(--phosphor)]">
                  MedSaver
                </span>
                <span className="font-mono-tech mt-0.5 hidden text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)] sm:inline">
                  IN-PHARMA · PMBJP INDEX
                </span>
              </div>
            </Link>

            <nav aria-label="Primary" className="flex items-center gap-1.5 sm:gap-2.5">
              <HeaderControls />
              <Link
                href="/play"
                className="font-mono-tech hidden whitespace-nowrap border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[10px] font-medium uppercase tracking-wider text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] md:inline-block md:px-3.5 md:text-xs"
              >
                Molecule ID
              </Link>
              <Link
                href="/calculator"
                className="font-mono-tech whitespace-nowrap border border-[var(--phosphor)] bg-[var(--phosphor)] px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--phosphor-ink)] transition hover:bg-[var(--phosphor-hover)] sm:px-4 sm:text-xs"
              >
                <span className="sm:hidden">Calculator</span>
                <span className="hidden sm:inline">Savings calculator</span>
              </Link>
            </nav>
          </div>
        </header>

        {children}

        <footer className="mt-16 border-t border-[var(--border-hairline)] bg-[var(--bg-footer)] px-4 py-8 sm:px-6">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-2xl">
              <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--phosphor)]">
                MedSaver · Informational Price Index
              </div>
              <FooterLiveCounter />
              <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
                MedSaver is informational only. Equivalent listings share the same active
                ingredient, strength, dosage form, and release type (sustained/extended release is
                never matched to immediate release). Reference MRPs come from the PMBJP Jan
                Aushadhi catalog and Indian branded MRP datasets. Always consult a qualified doctor
                or pharmacist before changing any medication. Not medical advice — check with your
                pharmacist before switching.
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
                Data sources: PMBJP Jan Aushadhi price list (PMBI), the Indian Medicine Dataset, NPPA
                ceiling prices and PubChem.{" "}
                <Link href="/about" className="underline decoration-[var(--phosphor)] underline-offset-2 hover:text-[var(--phosphor)]">
                  About the data
                </Link>
              </p>
            </div>
            <div className="font-mono-tech flex shrink-0 flex-wrap gap-4 text-xs uppercase tracking-wider text-[var(--ink-secondary)]">
              <Link href="/" className="transition hover:text-[var(--phosphor)]">Scanner</Link>
              <Link href="/calculator" className="transition hover:text-[var(--phosphor)]">Calculator</Link>
              <Link href="/play" className="transition hover:text-[var(--phosphor)]">Molecule ID</Link>
              <Link href="/about" className="transition hover:text-[var(--phosphor)]">About</Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}