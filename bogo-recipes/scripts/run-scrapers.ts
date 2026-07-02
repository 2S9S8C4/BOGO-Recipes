import "./_env";
import { runAllScrapers } from "@/lib/scrapers/runAll";
import { scoreAllRecipes } from "@/lib/matching/scoreRecipe";

async function main() {
  console.log("Running all retailer scrapers...");
  const results = await runAllScrapers();
  console.log("scraper results:", results);

  console.log("Scoring all cached recipes against current deals...");
  const scores = await scoreAllRecipes();
  console.log(`scored ${scores.length} recipes`);

  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
