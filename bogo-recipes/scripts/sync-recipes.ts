import "./_env";
import { syncRecipes } from "@/lib/spoonacular/sync";
import { scoreAllRecipes } from "@/lib/matching/scoreRecipe";

async function main() {
  const count = Number(process.argv[2] ?? 25);
  console.log(`Syncing ${count} recipes from Spoonacular...`);
  const result = await syncRecipes(count);
  console.log("sync result:", result);

  console.log("Scoring all cached recipes against current deals...");
  const scores = await scoreAllRecipes();
  console.log(`scored ${scores.length} recipes`);

  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
