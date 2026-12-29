import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Molecule ID",
  description: "Rotate a 3D molecule and identify the active pharmaceutical compound.",
  alternates: { canonical: "/play" },
};

export default function PlayLayout({ children }: { children: React.ReactNode }) {
  return children;
}
