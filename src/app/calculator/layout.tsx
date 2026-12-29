import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "My Medicines savings calculator",
  description:
    "Add your regular medicines and estimate yearly savings if you buy the same-salt Jan Aushadhi generic instead of the branded pack.",
  alternates: { canonical: "/calculator" },
  openGraph: {
    title: "My Medicines savings calculator | MedSaver",
    description:
      "Estimate yearly savings with same-salt Jan Aushadhi generics.",
    url: "/calculator",
  },
};

export default function CalculatorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
