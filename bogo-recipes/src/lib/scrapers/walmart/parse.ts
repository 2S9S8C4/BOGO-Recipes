import type { RawDeal } from "../types";

// Verified against a live fetch of walmart.com/c/kp/weekly-ad-sales: the page
// server-renders a Next.js `__NEXT_DATA__` blob containing the same product
// search results shown on the page, including sale pricing — no browser
// execution needed.
interface WalmartPriceInfo {
  linePrice?: string;
  linePriceDisplay?: string;
  wasPrice?: string;
}

interface WalmartItem {
  name?: string;
  priceInfo?: WalmartPriceInfo;
}

interface WalmartItemStack {
  items?: WalmartItem[];
}

interface WalmartNextData {
  props?: {
    pageProps?: {
      initialData?: {
        searchResult?: {
          itemStacks?: WalmartItemStack[];
        };
      };
    };
  };
}

export function parseWalmartNextData(
  html: string,
  sourceUrl: string
): RawDeal[] {
  const match = html.match(
    /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/
  );
  if (!match) return [];

  let data: WalmartNextData;
  try {
    data = JSON.parse(match[1]);
  } catch {
    return [];
  }

  const itemStacks =
    data.props?.pageProps?.initialData?.searchResult?.itemStacks ?? [];

  const deals: RawDeal[] = [];
  for (const stack of itemStacks) {
    for (const item of stack.items ?? []) {
      if (!item.name) continue;
      const price = item.priceInfo;
      // Only treat it as a deal when there's a "was" price to compare against
      // (a plain current price with no prior price isn't a sale signal).
      if (!price?.wasPrice) continue;

      deals.push({
        rawText: item.name,
        priceText: price.linePriceDisplay ?? price.linePrice,
        dealType: "sale",
        sourceUrl,
      });
    }
  }

  return deals;
}
