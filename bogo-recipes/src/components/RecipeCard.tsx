import Link from "next/link";
import { Badge } from "./Badge";
import type { RecipeListItem } from "@/lib/recipes/queries";

export function RecipeCard({ recipe }: { recipe: RecipeListItem }) {
  return (
    <Link
      href={`/recipes/${recipe.id}`}
      style={{
        display: "block",
        border: "1px solid #e5e7eb",
        borderRadius: 12,
        overflow: "hidden",
        textDecoration: "none",
        color: "inherit",
      }}
    >
      {recipe.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={recipe.imageUrl}
          alt={recipe.title}
          style={{ width: "100%", height: 160, objectFit: "cover" }}
        />
      )}
      <div style={{ padding: 12 }}>
        <div style={{ marginBottom: 8 }}>
          <Badge variant={recipe.salePercent > 0 ? "sale" : "neutral"}>
            {recipe.salePercent}% ingredients on sale
          </Badge>
        </div>
        <div style={{ fontWeight: 600 }}>{recipe.title}</div>
        {recipe.readyInMinutes != null && (
          <div style={{ fontSize: 13, color: "#6b7280", marginTop: 4 }}>
            {recipe.readyInMinutes} min
          </div>
        )}
      </div>
    </Link>
  );
}
