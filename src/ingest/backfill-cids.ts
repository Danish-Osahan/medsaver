import { config } from "dotenv";
config({ path: ".env.local" });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const { db } = await import("../lib/db");
  const { janAushadhiProducts } = await import("../db/schema");
  const { resolveCid } = await import("./pubchem");
  const { moleculeNames } = await import("../lib/composition");
  const { eq, gt } = await import("drizzle-orm");

  const rows = await db.select().from(janAushadhiProducts).where(gt(janAushadhiProducts.mrp, 0));
  const memo = new Map<string, number | null>(); // molecule name → CID, dedup PubChem calls
  let done = 0;
  let withCids = 0;

  const withRetry = async (fn: () => Promise<void>) => {
    for (let attempt = 1; ; attempt++) {
      try {
        return await fn();
      } catch (e) {
        if (attempt >= 4) throw e;
        await sleep(1000 * attempt); // backoff on transient ECONNRESET / Neon drop
      }
    }
  };

  for (const p of rows) {
    done++;
    if (p.cids && p.cids.length) {
      withCids++;
      continue;
    }
    try {
      const cids: number[] = [];
      for (const name of moleculeNames(p.product)) {
        if (!memo.has(name)) {
          memo.set(name, await resolveCid(name));
          await sleep(220); // PubChem politeness
        }
        const c = memo.get(name);
        if (c) cids.push(c);
      }
      const sorted = [...new Set(cids)].sort((a, b) => a - b);
      await withRetry(() =>
        db.update(janAushadhiProducts).set({ cids: sorted }).where(eq(janAushadhiProducts.code, p.code)).then(() => {})
      );
      if (sorted.length) withCids++;
    } catch (e) {
      console.warn(`skip ${p.code} (${p.product}):`, String(e).slice(0, 80));
    }
    if (done % 100 === 0) {
      console.log(`${done}/${rows.length} processed · ${withCids} with CIDs · ${memo.size} molecules resolved`);
    }
  }

  console.log(`\nBackfill done: ${done} products, ${withCids} with CIDs, ${memo.size} distinct molecules resolved.`);
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
