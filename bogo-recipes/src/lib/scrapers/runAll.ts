import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { deals, retailers } from "@/lib/db/schema";
import { normalizeIngredientName, sleep } from "./normalize";
import type { RetailerScraper } from "./types";
import { krogerScraper } from "./kroger/scraper";
import { walmartScraper } from "./walmart/scraper";
import { fetchFlippDealsByMerchant } from "./flipp/aggregator";

const REGISTERED_SCRAPERS: RetailerScraper[] = [krogerScraper, walmartScraper];

export interface ScraperRunResult {
  retailerSlug: string;
  dealsFound: number;
  dealsUpserted: number;
  error?: string;
}

async function ensureRetailer(
  slug: string,
  name: string
): Promise<number> {
  const [existing] = await db
    .select({ id: retailers.id })
    .from(retailers)
    .where(eq(retailers.slug, slug));
  if (existing) return existing.id;

  const [inserted] = await db
    .insert(retailers)
    .values({ name, slug })
    .returning({ id: retailers.id });
  return inserted.id;
}

async function upsertRetailerDeals(
  retailerId: number,
  rawDeals: Awaited<ReturnType<RetailerScraper["fetchDeals"]>>
): Promise<{ found: number; upserted: number }> {
  const rows = rawDeals
    .map((raw) => ({
      retailerId,
      rawText: raw.rawText,
      normalizedName: normalizeIngredientName(raw.rawText),
      priceText: raw.priceText ?? null,
      dealType: raw.dealType ?? "unknown",
      validFrom: raw.validFrom ?? null,
      validTo: raw.validTo ?? null,
      sourceUrl: raw.sourceUrl,
    }))
    .filter((row) => row.normalizedName.length > 0);

  await db.transaction(async (tx) => {
    await tx.delete(deals).where(eq(deals.retailerId, retailerId));
    if (rows.length > 0) {
      await tx.insert(deals).values(rows);
    }
  });

  return { found: rawDeals.length, upserted: rows.length };
}

export async function runAllScrapers(): Promise<ScraperRunResult[]> {
  const results: ScraperRunResult[] = [];

  // --- Official / direct scrapers ---
  for (const scraper of REGISTERED_SCRAPERS) {
    try {
      const retailerId = await ensureRetailer(
        scraper.retailerSlug,
        scraper.retailerName
      );
      const rawDeals = await scraper.fetchDeals();
      const { found, upserted } = await upsertRetailerDeals(retailerId, rawDeals);
      results.push({
        retailerSlug: scraper.retailerSlug,
        dealsFound: found,
        dealsUpserted: upserted,
      });
    } catch (err) {
      results.push({
        retailerSlug: scraper.retailerSlug,
        dealsFound: 0,
        dealsUpserted: 0,
        error: err instanceof Error ? err.message : String(err),
      });
    }
    await sleep(1000);
  }

  // --- Flipp multi-store flyer aggregator ---
  const flippZip =
    process.env.FLIPP_ZIP_CODE || process.env.KROGER_ZIP_CODE || "";
  if (flippZip) {
    try {
      const groups = await fetchFlippDealsByMerchant(flippZip);
      for (const group of groups) {
        try {
          const retailerId = await ensureRetailer(
            group.merchantSlug,
            group.merchantName
          );
          const { found, upserted } = await upsertRetailerDeals(
            retailerId,
            group.deals
          );
          results.push({
            retailerSlug: group.merchantSlug,
            dealsFound: found,
            dealsUpserted: upserted,
          });
        } catch (err) {
          results.push({
            retailerSlug: group.merchantSlug,
            dealsFound: 0,
            dealsUpserted: 0,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
    } catch (err) {
      results.push({
        retailerSlug: "flipp",
        dealsFound: 0,
        dealsUpserted: 0,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  } else {
    console.warn("[flipp] FLIPP_ZIP_CODE (or KROGER_ZIP_CODE) not set; skipping");
  }

  return results;
}
