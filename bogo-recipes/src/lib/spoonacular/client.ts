import { env } from "@/lib/config";
import type {
  SpoonacularComplexSearchResponse,
  SpoonacularRecipeInformation,
} from "./types";

const BASE_URL = "https://api.spoonacular.com";
const MIN_REQUEST_INTERVAL_MS = 1100; // free tier: 1 req/sec

let lastRequestAt = 0;

async function rateLimitedFetch(url: string): Promise<Response> {
  const wait = MIN_REQUEST_INTERVAL_MS - (Date.now() - lastRequestAt);
  if (wait > 0) {
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
  lastRequestAt = Date.now();

  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Spoonacular request failed (${res.status}): ${body}`);
  }
  return res;
}

export async function searchRecipeIds(count: number): Promise<number[]> {
  const url = `${BASE_URL}/recipes/complexSearch?apiKey=${env.SPOONACULAR_API_KEY}&number=${count}&addRecipeInformation=false`;
  const res = await rateLimitedFetch(url);
  const data = (await res.json()) as SpoonacularComplexSearchResponse;
  return data.results.map((r) => r.id);
}

export async function getRecipeInformation(
  id: number
): Promise<SpoonacularRecipeInformation> {
  const url = `${BASE_URL}/recipes/${id}/information?apiKey=${env.SPOONACULAR_API_KEY}`;
  const res = await rateLimitedFetch(url);
  return (await res.json()) as SpoonacularRecipeInformation;
}
