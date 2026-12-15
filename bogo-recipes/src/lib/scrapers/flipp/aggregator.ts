import type { RawDeal, DealType } from "../types";
import { sleep } from "../normalize";

const BASE = "https://backflipp.wishabi.com/flipp";
const LOCALE = "en-US";
const MIN_DELAY_MS = 250;

interface FlippFlyerMeta {
  id: number;
  merchant: string;
  merchant_id?: number;
  categories?: string[] | string;
  valid_from?: string;
  valid_to?: string;
}

interface FlippItem {
  name?: string;
  description?: string;
  current_price?: number | string | null;
  original_price?: number | string | null;
  price_text?: string | null;
  sale_story?: string | null;
  valid_from?: string;
  valid_to?: string;
  flyer_item_id?: number;
}

interface FlippFlyerResponse {
  items?: FlippItem[];
  flyer_items?: FlippItem[];
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

function toDateOnly(iso?: string): string | undefined {
  if (!iso) return undefined;
  return iso.slice(0, 10);
}

function inferDealType(item: FlippItem): DealType {
  const text = `${item.sale_story ?? ""} ${item.name ?? ""}`.toLowerCase();
  if (/bogo|buy one get one|buy 1 get 1|2 for 1/.test(text)) return "bogo";
  if (/rollback|price rollback/.test(text)) return "rollback";
  if (item.current_price != null) return "sale";
  return "unknown";
}

function formatPrice(item: FlippItem): string | undefined {
  if (item.price_text) return item.price_text;
  if (item.current_price != null) {
    const curr = Number(item.current_price);
    const orig =
      item.original_price != null ? Number(item.original_price) : undefined;
    if (!Number.isNaN(curr)) {
      return orig && !Number.isNaN(orig) && orig > curr
        ? `$${curr.toFixed(2)} (was $${orig.toFixed(2)})`
        : `$${curr.toFixed(2)}`;
    }
  }
  return item.sale_story ?? undefined;
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
    },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Flipp request failed (${res.status}) ${url}`);
  }
  return (await res.json()) as T;
}

export interface FlippMerchantDeals {
  merchantName: string;
  merchantSlug: string;
  deals: RawDeal[];
}

/**
 * Fetches weekly flyer deals from the public Flipp/Wishabi backend
 * for a given ZIP code. Returns deals grouped by merchant so the caller
 * can upsert them into the existing retailers/deals tables.
 */
export async function fetchFlippDealsByMerchant(
  zipCode: string
): Promise<FlippMerchantDeals[]> {
  if (!zipCode) {
    console.warn("[flipp] no ZIP code provided; skipping");
    return [];
  }

  const flyersUrl = `${BASE}/flyers?postal_code=${encodeURIComponent(zipCode)}&locale=${LOCALE}`;
  let flyerMetas: FlippFlyerMeta[] = [];
  try {
    const data = await fetchJson<{ flyers?: FlippFlyerMeta[] }>(flyersUrl);
    flyerMetas = data.flyers ?? [];
  } catch (err) {
    console.error("[flipp] failed to list flyers:", err);
    return [];
  }

  // Prefer grocery-oriented flyers; fall back to all if none match.
  const groceryish = flyerMetas.filter((f) => {
    const cats = Array.isArray(f.categories)
      ? f.categories
      : typeof f.categories === "string"
        ? [f.categories]
        : [];
    return cats.some((c) => /grocer|food|supermarket/i.test(c));
  });
  const targets = groceryish.length > 0 ? groceryish : flyerMetas;

  const byMerchant = new Map<string, FlippMerchantDeals>();

  for (const meta of targets) {
    if (!meta.id || !meta.merchant) continue;
    try {
      const detailUrl = `${BASE}/flyers/${meta.id}?postal_code=${encodeURIComponent(zipCode)}&locale=${LOCALE}`;
      const detail = await fetchJson<FlippFlyerResponse>(detailUrl);
      const items = detail.items ?? detail.flyer_items ?? [];

      const deals: RawDeal[] = [];
      for (const item of items) {
        const rawText = (item.name || item.description || "").trim();
        if (!rawText) continue;
        deals.push({
          rawText,
          priceText: formatPrice(item),
          dealType: inferDealType(item),
          validFrom: toDateOnly(item.valid_from ?? meta.valid_from),
          validTo: toDateOnly(item.valid_to ?? meta.valid_to),
          sourceUrl: `https://flipp.com/flyers/${meta.id}`,
        });
      }

      if (deals.length === 0) continue;

      const slug = slugify(meta.merchant);
      const existing = byMerchant.get(slug);
      if (existing) {
        existing.deals.push(...deals);
      } else {
        byMerchant.set(slug, {
          merchantName: meta.merchant,
          merchantSlug: slug,
          deals,
        });
      }

      await sleep(MIN_DELAY_MS);
    } catch (err) {
      console.warn(`[flipp] failed flyer ${meta.id} (${meta.merchant}):`, err);
    }
  }

  return Array.from(byMerchant.values());
}
