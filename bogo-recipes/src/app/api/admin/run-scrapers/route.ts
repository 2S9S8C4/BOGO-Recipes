import { NextResponse } from "next/server";
import { runAllScrapers } from "@/lib/scrapers/runAll";
import { scoreAllRecipes } from "@/lib/matching/scoreRecipe";

export async function POST() {
  const scraperResults = await runAllScrapers();
  const scores = await scoreAllRecipes();

  return NextResponse.json({ scraperResults, recipesScored: scores.length });
}
