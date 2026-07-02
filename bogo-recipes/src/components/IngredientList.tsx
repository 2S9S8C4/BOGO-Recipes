import { Badge } from "./Badge";
import type { IngredientWithMatch } from "@/lib/recipes/queries";

export function IngredientList({
  ingredients,
}: {
  ingredients: IngredientWithMatch[];
}) {
  return (
    <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
      {ingredients.map((ing) => (
        <li
          key={ing.id}
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "10px 0",
            borderBottom: "1px solid #f3f4f6",
          }}
        >
          <span>
            {ing.amount && ing.unit
              ? `${ing.amount} ${ing.unit} `
              : ing.amount
              ? `${ing.amount} `
              : ""}
            {ing.rawName}
          </span>
          {ing.onSale ? (
            <Badge variant="sale">
              On sale at {ing.retailerName}
              {ing.dealPriceText ? ` — ${ing.dealPriceText}` : ""}
            </Badge>
          ) : (
            <Badge variant="neutral">Not on sale</Badge>
          )}
        </li>
      ))}
    </ul>
  );
}
