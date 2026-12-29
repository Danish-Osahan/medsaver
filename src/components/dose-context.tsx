"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

type DoseContextValue = {
  unitsPerDay: number;
  setUnitsPerDay: (n: number) => void;
};

const DoseContext = createContext<DoseContextValue | null>(null);

/** Shares the daily-dose choice between the savings panel and the price list. */
export function DoseProvider({ children }: { children: ReactNode }) {
  const [unitsPerDay, setUnitsPerDay] = useState(1);
  const value = useMemo(() => ({ unitsPerDay, setUnitsPerDay }), [unitsPerDay]);
  return <DoseContext.Provider value={value}>{children}</DoseContext.Provider>;
}

/** Returns null when rendered outside a DoseProvider. */
export function useDose(): DoseContextValue | null {
  return useContext(DoseContext);
}
