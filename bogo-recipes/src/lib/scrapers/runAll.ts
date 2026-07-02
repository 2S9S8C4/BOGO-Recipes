import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { deals, retailers } from "@/lib/db/schema";
import { normalizeIngredientName, sleep } from "./normalize";
import type { RetailerScraper } from "./types";
import { krogerScraper } from "./kroger/scraper";
import { walmartScraper } from "./walmart/scraper";

const REGISTERED_SCRAPERS: RetailerScraper[] = [krogerScraper, walmartScraper];

export interface ScraperRunResult {
  retailerSlug: string;
  dealsFound: number;
  dealsUpserted: number;
  error?: string;
}

async function ensureRetailer(scraper: RetailerScraper): Promise<number> {
  const [existing] = await db
    .select({ id: retailers.id })
    .from(retailers)
    .where(eq(retailers.slug, scraper.retailerSlug));
  if (existing) return existing.id;

  const [inserted] = await db
    .insert(retailers)
    .values({ name: scraper.retailerName, slug: scraper.retailerSlug })
    .returning({ id: retailers.id });
  return inserted.id;
}

export async function runAllScrapers(): Promise<ScraperRunResult[]> {
  const results: ScraperRunResult[] = [];

  for (const scraper of REGISTERED_SCRAPERS) {
    try {
      const retailerId = await ensureRetailer(scraper);
      const rawDeals = await scraper.fetchDeals();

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

      // Weekly ads wholesale-replace the prior week's deals for a retailer,
      // so each scrape pass clears that retailer's deals and re-inserts fresh.
      await db.transaction(async (tx) => {
        await tx.delete(deals).where(eq(deals.retailerId, retailerId));
        if (rows.length > 0) {
          await tx.insert(deals).values(rows);
        }
      });

      results.push({
        retailerSlug: scraper.retailerSlug,
        dealsFound: rawDeals.length,
        dealsUpserted: rows.length,
      });
    } catch (err) {
      results.push({
        retailerSlug: scraper.retailerSlug,
        dealsFound: 0,
        dealsUpserted: 0,
        error: err instanceof Error ? err.message : String(err),
      });
    }

    // be polite between retailers, not just within a single retailer's requests
    await sleep(1000);
  }

  return results;
}
