import { Suspense } from "react";
import { RecipeList } from "@/components/RecipeList";
import { SalePercentFilter } from "@/components/SalePercentFilter";
import { listRecipes } from "@/lib/recipes/queries";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ minSalePercent?: string }>;
}) {
  const { minSalePercent } = await searchParams;
  const recipes = await listRecipes({
    minSalePercent: minSalePercent ? Number(minSalePercent) : 0,
  });

  return (
    <main style={{ maxWidth: 1100, margin: "0 auto", padding: "32px 16px" }}>
      <h1 style={{ marginBottom: 4 }}>BOGO Recipes</h1>
      <p style={{ color: "#6b7280", marginBottom: 24 }}>
        Recipes ranked by how much of their ingredient list is currently on
        sale nearby.
      </p>
      <Suspense>
        <SalePercentFilter />
      </Suspense>
      <RecipeList recipes={recipes} />
    </main>
  );
}
