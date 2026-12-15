// Deal text must normalize identically to recipe-ingredient text so fuzzy
// matching compares like-for-like — re-export the single shared implementation.
export { normalizeIngredientName } from "@/lib/matching/ingredientNormalize";

const ROBOTS_CACHE = new Map<string, { allowed: boolean; checkedAt: number }>();
const ROBOTS_CACHE_TTL_MS = 1000 * 60 * 30; // 30 min

/**
 * Checks robots.txt for the given URL.
 * Under the loosened policy this is advisory only: callers should log the
 * result but proceed with the request unless they have a specific reason not to.
 */
export async function isPathAllowedByRobots(
  pageUrl: string,
  userAgent = "BOGORecipesBot"
): Promise<boolean> {
  const url = new URL(pageUrl);
  const robotsUrl = `${url.protocol}//${url.host}/robots.txt`;

  const cached = ROBOTS_CACHE.get(robotsUrl);
  if (cached && Date.now() - cached.checkedAt < ROBOTS_CACHE_TTL_MS) {
    return cached.allowed;
  }

  let allowed = true;
  try {
    const res = await fetch(robotsUrl, { headers: { "User-Agent": userAgent } });
    if (res.ok) {
      const text = await res.text();
      allowed = isPathAllowed(text, url.pathname, userAgent);
    }
  } catch {
    // If robots.txt is unreachable, default to allowed.
    allowed = true;
  }

  ROBOTS_CACHE.set(robotsUrl, { allowed, checkedAt: Date.now() });
  return allowed;
}

// Minimal robots.txt parser: finds the most specific matching User-agent
// block (falls back to "*") and checks Disallow rules against the path.
function isPathAllowed(
  robotsTxt: string,
  path: string,
  userAgent: string
): boolean {
  const lines = robotsTxt.split("\n").map((l) => l.trim());
  let currentAgents: string[] = [];
  const disallowRules: Record<string, string[]> = {};

  for (const line of lines) {
    if (!line || line.startsWith("#")) continue;
    const [rawKey, ...rest] = line.split(":");
    const key = rawKey.trim().toLowerCase();
    const value = rest.join(":").trim();

    if (key === "user-agent") {
      currentAgents = [value.toLowerCase()];
    } else if (key === "disallow") {
      for (const agent of currentAgents) {
        disallowRules[agent] = disallowRules[agent] || [];
        if (value) disallowRules[agent].push(value);
      }
    }
  }

  const specific = disallowRules[userAgent.toLowerCase()] ?? [];
  const wildcard = disallowRules["*"] ?? [];
  const rules = specific.length > 0 ? specific : wildcard;

  return !rules.some((rule) => path.startsWith(rule));
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
