import { eq, gte, inArray, isNull, or } from "drizzle-orm";
import * as fuzzball from "fuzzball";
import { db } from "@/lib/db";
import {
  deals,
  recipeIngredientMatches,
  recipeIngredients,
  recipeMatchScores,
  recipes,
} from "@/lib/db/schema";
import { isStapleIngredient } from "./ingredientNormalize";

const MATCH_CONFIDENCE_THRESHOLD = 80;

interface DealCandidate {
  id: number;
  normalizedName: string;
}

interface ScoreOutcome {
  recipeId: number;
  totalIngredients: number;
  matchedIngredients: number;
  salePercent: number;
}

// Loads currently-valid deals once per scoring batch (not per-recipe) since
// the candidate set is the same for every recipe being scored.
async function loadCurrentDeals(): Promise<DealCandidate[]> {
  const today = new Date().toISOString().slice(0, 10);
  const rows = await db
    .select({ id: deals.id, normalizedName: deals.normalizedName })
    .from(deals)
    .where(or(isNull(deals.validTo), gte(deals.validTo, today)));
  return rows;
}

function findBestDealMatch(
  ingredientNormalizedName: string,
  dealCandidates: DealCandidate[]
): { deal: DealCandidate; score: number } | null {
  if (dealCandidates.length === 0) return null;

  const choices = dealCandidates.map((d) => d.normalizedName);
  const results = fuzzball.extract(ingredientNormalizedName, choices, {
    scorer: fuzzball.token_sort_ratio,
    returnObjects: true,
  }) as Array<{ choice: string; score: number; key: number }>;

  if (results.length === 0) return null;

  const best = results.reduce((max, r) => (r.score > max.score ? r : max));
  if (best.score < MATCH_CONFIDENCE_THRESHOLD) return null;

  return { deal: dealCandidates[best.key], score: best.score };
}

export async function scoreRecipe(recipeId: number): Promise<ScoreOutcome> {
  const dealCandidates = await loadCurrentDeals();
  return scoreRecipeAgainstDeals(recipeId, dealCandidates);
}

async function scoreRecipeAgainstDeals(
  recipeId: number,
  dealCandidates: DealCandidate[]
): Promise<ScoreOutcome> {
  const ingredients = await db
    .select({
      id: recipeIngredients.id,
      normalizedName: recipeIngredients.normalizedName,
    })
    .from(recipeIngredients)
    .where(eq(recipeIngredients.recipeId, recipeId));

  const scoreable = ingredients.filter(
    (ing) => !isStapleIngredient(ing.normalizedName)
  );

  const matches: Array<{
    recipeIngredientId: number;
    dealId: number;
    matchScore: number;
  }> = [];

  for (const ing of scoreable) {
    const match = findBestDealMatch(ing.normalizedName, dealCandidates);
    if (match) {
      matches.push({
        recipeIngredientId: ing.id,
        dealId: match.deal.id,
        matchScore: match.score,
      });
    }
  }

  const totalIngredients = ingredients.length;
  const matchedIngredients = matches.length;
  const salePercent =
    totalIngredients > 0
      ? Math.round((matchedIngredients / totalIngredients) * 100)
      : 0;

  await db.transaction(async (tx) => {
    const ingredientIds = ingredients.map((i) => i.id);
    if (ingredientIds.length > 0) {
      await tx
        .delete(recipeIngredientMatches)
        .where(inArray(recipeIngredientMatches.recipeIngredientId, ingredientIds));
    }

    if (matches.length > 0) {
      await tx.insert(recipeIngredientMatches).values(
        matches.map((m) => ({
          recipeIngredientId: m.recipeIngredientId,
          dealId: m.dealId,
          matchScore: String(m.matchScore),
        }))
      );
    }

    const [existing] = await tx
      .select({ id: recipeMatchScores.id })
      .from(recipeMatchScores)
      .where(eq(recipeMatchScores.recipeId, recipeId));

    if (existing) {
      await tx
        .update(recipeMatchScores)
        .set({
          totalIngredients,
          matchedIngredients,
          salePercent: String(salePercent),
          computedAt: new Date(),
        })
        .where(eq(recipeMatchScores.id, existing.id));
    } else {
      await tx.insert(recipeMatchScores).values({
        recipeId,
        totalIngredients,
        matchedIngredients,
        salePercent: String(salePercent),
      });
    }
  });

  return { recipeId, totalIngredients, matchedIngredients, salePercent };
}

// Re-scores every cached recipe against the current deal set. Run after
// every scraper pass and every Spoonacular sync.
export async function scoreAllRecipes(): Promise<ScoreOutcome[]> {
  const dealCandidates = await loadCurrentDeals();
  const allRecipes = await db.select({ id: recipes.id }).from(recipes);

  const outcomes: ScoreOutcome[] = [];
  for (const r of allRecipes) {
    outcomes.push(await scoreRecipeAgainstDeals(r.id, dealCandidates));
  }
  return outcomes;
}
