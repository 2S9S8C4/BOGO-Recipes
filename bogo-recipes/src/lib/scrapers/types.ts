export type DealType = "sale" | "bogo" | "rollback" | "unknown";

export interface RawDeal {
  rawText: string;
  priceText?: string;
  dealType?: DealType;
  validFrom?: string; // YYYY-MM-DD
  validTo?: string; // YYYY-MM-DD
  sourceUrl: string;
}

export interface RetailerScraper {
  retailerSlug: string;
  retailerName: string;
  fetchDeals(): Promise<RawDeal[]>;
}
