import "./_env";
import { db } from "@/lib/db";
import { retailers } from "@/lib/db/schema";

const SEED_RETAILERS = [
  { name: "Kroger", slug: "kroger", websiteUrl: "https://www.kroger.com" },
  { name: "Walmart", slug: "walmart", websiteUrl: "https://www.walmart.com" },
];

async function main() {
  for (const r of SEED_RETAILERS) {
    await db.insert(retailers).values(r).onConflictDoNothing();
    console.log(`seeded retailer: ${r.name}`);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
