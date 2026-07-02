import { desc, eq, gte } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  deals,
  recipeIngredientMatches,
  recipeIngredients,
  recipeMatchScores,
  recipes,
  retailers,
} from "@/lib/db/schema";

export interface RecipeListItem {
  id: number;
  title: string;
  imageUrl: string | null;
  readyInMinutes: number | null;
  salePercent: number;
}

export async function listRecipes(opts: {
  minSalePercent?: number;
}): Promise<RecipeListItem[]> {
  const minSalePercent = opts.minSalePercent ?? 0;

  const rows = await db
    .select({
      id: recipes.id,
      title: recipes.title,
      imageUrl: recipes.imageUrl,
      readyInMinutes: recipes.readyInMinutes,
      salePercent: recipeMatchScores.salePercent,
    })
    .from(recipes)
    .innerJoin(recipeMatchScores, eq(recipeMatchScores.recipeId, recipes.id))
    .where(gte(recipeMatchScores.salePercent, String(minSalePercent)))
    .orderBy(desc(recipeMatchScores.salePercent));

  return rows.map((r) => ({
    ...r,
    salePercent: Number(r.salePercent),
  }));
}

export interface IngredientWithMatch {
  id: number;
  rawName: string;
  amount: string | null;
  unit: string | null;
  onSale: boolean;
  retailerName: string | null;
  dealPriceText: string | null;
}

export interface RecipeDetail {
  id: number;
  title: string;
  imageUrl: string | null;
  readyInMinutes: number | null;
  servings: number | null;
  sourceUrl: string | null;
  cuisines: string[] | null;
  diets: string[] | null;
  salePercent: number;
  ingredients: IngredientWithMatch[];
}

export async function getRecipeDetail(
  recipeId: number
): Promise<RecipeDetail | null> {
  const [recipe] = await db.select().from(recipes).where(eq(recipes.id, recipeId));
  if (!recipe) return null;

  const [score] = await db
    .select()
    .from(recipeMatchScores)
    .where(eq(recipeMatchScores.recipeId, recipeId));

  const ingredientRows = await db
    .select({
      id: recipeIngredients.id,
      rawName: recipeIngredients.rawName,
      amount: recipeIngredients.amount,
      unit: recipeIngredients.unit,
      retailerName: retailers.name,
      dealPriceText: deals.priceText,
    })
    .from(recipeIngredients)
    .leftJoin(
      recipeIngredientMatches,
      eq(recipeIngredientMatches.recipeIngredientId, recipeIngredients.id)
    )
    .leftJoin(deals, eq(deals.id, recipeIngredientMatches.dealId))
    .leftJoin(retailers, eq(retailers.id, deals.retailerId))
    .where(eq(recipeIngredients.recipeId, recipeId));

  return {
    id: recipe.id,
    title: recipe.title,
    imageUrl: recipe.imageUrl,
    readyInMinutes: recipe.readyInMinutes,
    servings: recipe.servings,
    sourceUrl: recipe.sourceUrl,
    cuisines: recipe.cuisines,
    diets: recipe.diets,
    salePercent: score ? Number(score.salePercent) : 0,
    ingredients: ingredientRows.map((row) => ({
      id: row.id,
      rawName: row.rawName,
      amount: row.amount,
      unit: row.unit,
      onSale: row.retailerName != null,
      retailerName: row.retailerName,
      dealPriceText: row.dealPriceText,
    })),
  };
}
