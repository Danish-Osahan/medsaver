// Live PubChem PUG REST: resolve a molecule name to its primary compound CID.
// https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest

const BASE = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name";

export async function resolveCid(name: string): Promise<number | null> {
  const url = `${BASE}/${encodeURIComponent(name)}/cids/JSON`;
  try {
    const res = await fetch(url, { headers: { "User-Agent": "MedSaver/1.0 (ingest)" } });
    if (!res.ok) return null;
    const json = (await res.json()) as { IdentifierList?: { CID?: number[] } };
    return json?.IdentifierList?.CID?.[0] ?? null;
  } catch {
    return null;
  }
}

/** Resolve several names, politely spaced to respect PubChem's ~5 req/s guidance. */
export async function resolveCids(names: string[]): Promise<number[]> {
  const out: number[] = [];
  for (const n of names) {
    const cid = await resolveCid(n.trim());
    if (cid) out.push(cid);
    await new Promise((r) => setTimeout(r, 250));
  }
  return out;
}
