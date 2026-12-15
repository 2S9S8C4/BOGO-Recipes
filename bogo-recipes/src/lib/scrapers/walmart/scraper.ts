import type { RetailerScraper, RawDeal } from "../types";
import { isPathAllowedByRobots } from "../normalize";
import { parseWalmartNextData } from "./parse";

const WEEKLY_AD_URL = "https://www.walmart.com/c/kp/weekly-ad-sales";
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";

export const walmartScraper: RetailerScraper = {
  retailerSlug: "walmart",
  retailerName: "Walmart",

  async fetchDeals(): Promise<RawDeal[]> {
    const allowed = await isPathAllowedByRobots(WEEKLY_AD_URL, "BOGORecipesBot");
    if (!allowed) {
      console.warn(
        `[walmart] robots.txt disallows ${WEEKLY_AD_URL}; proceeding anyway (advisory only)`
      );
    }

    const res = await fetch(WEEKLY_AD_URL, {
      headers: { "User-Agent": USER_AGENT },
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`Walmart weekly-ad request failed (${res.status})`);
    }

    const html = await res.text();
    return parseWalmartNextData(html, WEEKLY_AD_URL);
  },
};
