import { NextResponse } from "next/server";
import { syncRecipes } from "@/lib/spoonacular/sync";
import { scoreAllRecipes } from "@/lib/matching/scoreRecipe";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const count = typeof body.count === "number" ? body.count : 25;

  const syncResult = await syncRecipes(count);
  const scores = await scoreAllRecipes();

  return NextResponse.json({ syncResult, recipesScored: scores.length });
}
