import { db } from "@/lib/db";
import { recipeIngredients } from "@/lib/db/schema";
import { isStapleIngredient } from "@/lib/matching/ingredientNormalize";
import type { RetailerScraper, RawDeal } from "../types";
import { sleep } from "../normalize";
import { findNearestLocationId, searchProductsOnSale } from "./api";

const MIN_REQUEST_INTERVAL_MS = 300;

async function distinctIngredientTerms(): Promise<string[]> {
  const rows = await db
    .selectDistinct({ normalizedName: recipeIngredients.normalizedName })
    .from(recipeIngredients);
  return rows
    .map((r) => r.normalizedName)
    .filter((name) => name.length > 0 && !isStapleIngredient(name));
}

// Kroger's public developer API (developer.kroger.com) replaces the earlier
// approach of scraping kroger.com/weeklyad directly. That page requires a
// real browser and its data shape was never verified against the live site;
// this API is documented, requires no scraping, and returns real per-store
// regular/promo pricing. It's search-oriented rather than a bulk deal feed,
// so it's queried once per distinct ingredient name already cached from
// synced recipes.
export const krogerScraper: RetailerScraper = {
  retailerSlug: "kroger",
  retailerName: "Kroger",

  async fetchDeals(): Promise<RawDeal[]> {
    const zipCode = process.env.KROGER_ZIP_CODE;
    if (!zipCode) {
      console.warn("[kroger] KROGER_ZIP_CODE not set; skipping");
      return [];
    }

    const locationId = await findNearestLocationId(zipCode);
    const terms = await distinctIngredientTerms();

    const deals: RawDeal[] = [];
    for (const term of terms) {
      const products = await searchProductsOnSale(term, locationId);
      for (const product of products) {
        deals.push({
          rawText: product.description,
          priceText: `$${product.promoPrice.toFixed(2)} (reg $${product.regularPrice.toFixed(2)})`,
          dealType: "sale",
          sourceUrl: `https://www.kroger.com/p/-/${product.productId}`,
        });
      }
      await sleep(MIN_REQUEST_INTERVAL_MS);
    }

    return deals;
  },
};
