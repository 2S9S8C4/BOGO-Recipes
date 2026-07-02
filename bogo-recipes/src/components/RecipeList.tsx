import { RecipeCard } from "./RecipeCard";
import type { RecipeListItem } from "@/lib/recipes/queries";

export function RecipeList({ recipes }: { recipes: RecipeListItem[] }) {
  if (recipes.length === 0) {
    return (
      <p style={{ color: "#6b7280" }}>
        No recipes match this filter yet. Try lowering the sale-percent
        threshold, or run a Spoonacular/scraper refresh.
      </p>
    );
  }

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
        gap: 16,
      }}
    >
      {recipes.map((recipe) => (
        <RecipeCard key={recipe.id} recipe={recipe} />
      ))}
    </div>
  );
}
