import { notFound } from "next/navigation";
import { IngredientList } from "@/components/IngredientList";
import { Badge } from "@/components/Badge";
import { getRecipeDetail } from "@/lib/recipes/queries";

export default async function RecipeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const recipe = await getRecipeDetail(Number(id));
  if (!recipe) notFound();

  return (
    <main style={{ maxWidth: 700, margin: "0 auto", padding: "32px 16px" }}>
      {recipe.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={recipe.imageUrl}
          alt={recipe.title}
          style={{
            width: "100%",
            maxHeight: 320,
            objectFit: "cover",
            borderRadius: 12,
            marginBottom: 16,
          }}
        />
      )}
      <Badge variant={recipe.salePercent > 0 ? "sale" : "neutral"}>
        {recipe.salePercent}% ingredients on sale
      </Badge>
      <h1 style={{ marginTop: 8 }}>{recipe.title}</h1>
      <div style={{ color: "#6b7280", marginBottom: 24 }}>
        {recipe.readyInMinutes != null && <span>{recipe.readyInMinutes} min</span>}
        {recipe.servings != null && <span> · {recipe.servings} servings</span>}
      </div>

      <h2 style={{ fontSize: 18, marginBottom: 8 }}>Ingredients</h2>
      <IngredientList ingredients={recipe.ingredients} />

      {recipe.sourceUrl && (
        <p style={{ marginTop: 24, fontSize: 13, color: "#9ca3af" }}>
          Recipe sourced via{" "}
          <a href={recipe.sourceUrl} target="_blank" rel="noopener noreferrer">
            original recipe link
          </a>{" "}
          (Spoonacular).
        </p>
      )}
    </main>
  );
}
