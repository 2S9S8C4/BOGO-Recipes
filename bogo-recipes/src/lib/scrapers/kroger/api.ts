const BASE_URL = "https://api.kroger.com/v1";

interface TokenResponse {
  access_token: string;
  expires_in: number;
}

interface KrogerProductPrice {
  regular?: number;
  promo?: number;
}

interface KrogerProductItem {
  price?: KrogerProductPrice;
}

interface KrogerProduct {
  productId: string;
  description: string;
  items?: KrogerProductItem[];
}

interface KrogerProductsResponse {
  data: KrogerProduct[];
}

interface KrogerLocation {
  locationId: string;
}

interface KrogerLocationsResponse {
  data: KrogerLocation[];
}

let cachedToken: { value: string; expiresAt: number } | null = null;

function requireCredentials(): { clientId: string; clientSecret: string } {
  const clientId = process.env.KROGER_CLIENT_ID;
  const clientSecret = process.env.KROGER_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error(
      "KROGER_CLIENT_ID and KROGER_CLIENT_SECRET must be set (register a free app at developer.kroger.com)"
    );
  }
  return { clientId, clientSecret };
}

async function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.value;
  }

  const { clientId, clientSecret } = requireCredentials();
  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

  const res = await fetch(`${BASE_URL}/connect/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials&scope=product.compact",
  });
  if (!res.ok) {
    throw new Error(`Kroger token request failed (${res.status}): ${await res.text()}`);
  }

  const data = (await res.json()) as TokenResponse;
  cachedToken = {
    value: data.access_token,
    // refresh a minute early to avoid racing the real expiry
    expiresAt: Date.now() + (data.expires_in - 60) * 1000,
  };
  return cachedToken.value;
}

async function krogerFetch(path: string): Promise<Response> {
  const token = await getAccessToken();
  return fetch(`${BASE_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function findNearestLocationId(zipCode: string): Promise<string> {
  const res = await krogerFetch(
    `/locations?filter.zipCode.near=${encodeURIComponent(zipCode)}&filter.limit=1`
  );
  if (!res.ok) {
    throw new Error(`Kroger locations request failed (${res.status}): ${await res.text()}`);
  }
  const data = (await res.json()) as KrogerLocationsResponse;
  const location = data.data[0];
  if (!location) {
    throw new Error(`No Kroger location found near zip code ${zipCode}`);
  }
  return location.locationId;
}

export interface KrogerPricedProduct {
  productId: string;
  description: string;
  regularPrice: number;
  promoPrice: number;
}

// Kroger's public API is product-search-oriented (no bulk "weekly ad" feed),
// so callers search by term (e.g. an ingredient name) rather than listing all
// current deals at once.
export async function searchProductsOnSale(
  term: string,
  locationId: string
): Promise<KrogerPricedProduct[]> {
  const res = await krogerFetch(
    `/products?filter.term=${encodeURIComponent(term)}&filter.locationId=${locationId}&filter.limit=5`
  );
  if (!res.ok) {
    throw new Error(`Kroger products request failed (${res.status}): ${await res.text()}`);
  }
  const data = (await res.json()) as KrogerProductsResponse;

  const onSale: KrogerPricedProduct[] = [];
  for (const product of data.data) {
    const price = product.items?.[0]?.price;
    if (
      price?.regular != null &&
      price?.promo != null &&
      price.promo > 0 &&
      price.promo < price.regular
    ) {
      onSale.push({
        productId: product.productId,
        description: product.description,
        regularPrice: price.regular,
        promoPrice: price.promo,
      });
    }
  }
  return onSale;
}
