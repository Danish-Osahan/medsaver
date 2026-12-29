import { config } from "dotenv";
config({ path: ".env.local" });

// import after env is loaded (db client reads DATABASE_URL at module load)
(async () => {
  const { runIngest } = await import("./pipeline");
  const summary = await runIngest();
  console.log("\ningest complete:", summary);
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
