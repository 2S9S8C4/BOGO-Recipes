import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { recipes, recipeIngredients } from "@/lib/db/schema";
import { normalizeIngredientName } from "@/lib/matching/ingredientNormalize";
import { searchRecipeIds, getRecipeInformation } from "./client";

export interface SyncResult {
  requested: number;
  synced: number;
  failed: number;
}

// Pulls `count` recipes from Spoonacular and upserts them into the local
// cache. Budget-aware: each recipe costs ~2 Spoonacular requests (search +
// detail), so keep `count` well under the free-tier 150 req/day ceiling.
export async function syncRecipes(count: number): Promise<SyncResult> {
  const ids = await searchRecipeIds(count);
  let synced = 0;
  let failed = 0;

  for (const id of ids) {
    try {
      const info = await getRecipeInformation(id);
      await upsertRecipe(info);
      synced++;
    } catch (err) {
      console.error(`[spoonacular sync] failed to sync recipe ${id}:`, err);
      failed++;
    }
  }

  return { requested: ids.length, synced, failed };
}

async function upsertRecipe(
  info: Awaited<ReturnType<typeof getRecipeInformation>>
): Promise<void> {
  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: recipes.id })
      .from(recipes)
      .where(eq(recipes.spoonacularId, info.id));

    let recipeId: number;
    if (existing) {
      recipeId = existing.id;
      await tx
        .update(recipes)
        .set({
          title: info.title,
          imageUrl: info.image ?? null,
          readyInMinutes: info.readyInMinutes ?? null,
          servings: info.servings ?? null,
          sourceUrl: info.sourceUrl ?? null,
          cuisines: info.cuisines ?? [],
          diets: info.diets ?? [],
          rawJson: info,
          cachedAt: new Date(),
        })
        .where(eq(recipes.id, recipeId));
      await tx.delete(recipeIngredients).where(eq(recipeIngredients.recipeId, recipeId));
    } else {
      const [inserted] = await tx
        .insert(recipes)
        .values({
          spoonacularId: info.id,
          title: info.title,
          imageUrl: info.image ?? null,
          readyInMinutes: info.readyInMinutes ?? null,
          servings: info.servings ?? null,
          sourceUrl: info.sourceUrl ?? null,
          cuisines: info.cuisines ?? [],
          diets: info.diets ?? [],
          rawJson: info,
        })
        .returning({ id: recipes.id });
      recipeId = inserted.id;
    }

    const ingredients = info.extendedIngredients ?? [];
    if (ingredients.length > 0) {
      await tx.insert(recipeIngredients).values(
        ingredients.map((ing) => ({
          recipeId,
          spoonacularIngredientId: ing.id,
          rawName: ing.name,
          normalizedName: normalizeIngredientName(ing.name),
          amount: ing.amount != null ? String(ing.amount) : null,
          unit: ing.unit || null,
        }))
      );
    }
  });
}
