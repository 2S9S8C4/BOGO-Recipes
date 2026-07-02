const MARKETING_WORDS = new Set([
  "fresh",
  "premium",
  "all natural",
  "natural",
  "organic",
  "select",
  "select cuts",
  "family pack",
  "value pack",
  "large",
  "small",
  "extra",
  "jumbo",
  "boneless",
  "skinless",
  "USDA",
  "USDA choice",
  "grade A",
]);

// Recognized generic pantry staples that produce meaningless fuzzy-match
// noise (almost every deal/recipe touches salt, water, etc.) — excluded
// from sale-match scoring entirely.
export const STAPLE_INGREDIENTS = new Set([
  "salt",
  "water",
  "pepper",
  "black pepper",
  "sugar",
  "oil",
  "olive oil",
  "vegetable oil",
  "flour",
  "all purpose flour",
  "baking powder",
  "baking soda",
  "vanilla extract",
  "ice",
  "ice cubes",
]);

const SIZE_UNIT_PATTERN =
  /\b\d+(\.\d+)?\s*(oz|lb|lbs|g|kg|ml|l|ct|count|pack|pk)\b/gi;

export function normalizeIngredientName(raw: string): string {
  let s = raw.toLowerCase().trim();

  // strip parenthetical notes, e.g. "chicken breast (boneless)"
  s = s.replace(/\([^)]*\)/g, " ");

  // strip size/quantity tokens like "12oz", "family pack"
  s = s.replace(SIZE_UNIT_PATTERN, " ");

  // strip punctuation
  s = s.replace(/[^a-z\s]/g, " ");

  // strip known marketing/descriptor words
  for (const word of MARKETING_WORDS) {
    s = s.replace(new RegExp(`\\b${word}\\b`, "g"), " ");
  }

  // collapse whitespace
  s = s.replace(/\s+/g, " ").trim();

  // naive singularize: drop a trailing "es" or "s" (but not for short words)
  if (s.endsWith("ies") && s.length > 5) {
    s = s.slice(0, -3) + "y";
  } else if (s.endsWith("es") && s.length > 4) {
    s = s.slice(0, -2);
  } else if (s.endsWith("s") && !s.endsWith("ss") && s.length > 3) {
    s = s.slice(0, -1);
  }

  return s;
}

export function isStapleIngredient(normalizedName: string): boolean {
  return STAPLE_INGREDIENTS.has(normalizedName);
}
