import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  numeric,
  timestamp,
  date,
  jsonb,
  index,
} from "drizzle-orm/pg-core";

export const retailers = pgTable("retailers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  slug: text("slug").notNull().unique(),
  websiteUrl: text("website_url"),
  isActive: boolean("is_active").notNull().default(true),
});

export const deals = pgTable(
  "deals",
  {
    id: serial("id").primaryKey(),
    retailerId: integer("retailer_id")
      .notNull()
      .references(() => retailers.id),
    rawText: text("raw_text").notNull(),
    normalizedName: text("normalized_name").notNull(),
    priceText: text("price_text"),
    dealType: text("deal_type"), // 'sale' | 'bogo' | 'rollback' | 'unknown'
    validFrom: date("valid_from"),
    validTo: date("valid_to"),
    scrapedAt: timestamp("scraped_at").notNull().defaultNow(),
    sourceUrl: text("source_url"),
  },
  (table) => [
    index("deals_normalized_name_idx").on(table.normalizedName),
    index("deals_retailer_valid_to_idx").on(table.retailerId, table.validTo),
  ]
);

export const recipes = pgTable("recipes", {
  id: serial("id").primaryKey(),
  spoonacularId: integer("spoonacular_id").notNull().unique(),
  title: text("title").notNull(),
  imageUrl: text("image_url"),
  readyInMinutes: integer("ready_in_minutes"),
  servings: integer("servings"),
  sourceUrl: text("source_url"),
  cuisines: text("cuisines").array(),
  diets: text("diets").array(),
  rawJson: jsonb("raw_json"),
  cachedAt: timestamp("cached_at").notNull().defaultNow(),
});

export const recipeIngredients = pgTable(
  "recipe_ingredients",
  {
    id: serial("id").primaryKey(),
    recipeId: integer("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    spoonacularIngredientId: integer("spoonacular_ingredient_id"),
    rawName: text("raw_name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    amount: numeric("amount"),
    unit: text("unit"),
  },
  (table) => [
    index("recipe_ingredients_normalized_name_idx").on(table.normalizedName),
    index("recipe_ingredients_recipe_id_idx").on(table.recipeId),
  ]
);

export const recipeMatchScores = pgTable(
  "recipe_match_scores",
  {
    id: serial("id").primaryKey(),
    recipeId: integer("recipe_id")
      .notNull()
      .unique()
      .references(() => recipes.id, { onDelete: "cascade" }),
    totalIngredients: integer("total_ingredients").notNull(),
    matchedIngredients: integer("matched_ingredients").notNull(),
    salePercent: numeric("sale_percent").notNull(),
    computedAt: timestamp("computed_at").notNull().defaultNow(),
  },
  (table) => [index("recipe_match_scores_sale_percent_idx").on(table.salePercent)]
);

export const recipeIngredientMatches = pgTable(
  "recipe_ingredient_matches",
  {
    id: serial("id").primaryKey(),
    recipeIngredientId: integer("recipe_ingredient_id")
      .notNull()
      .references(() => recipeIngredients.id, { onDelete: "cascade" }),
    dealId: integer("deal_id")
      .notNull()
      .references(() => deals.id, { onDelete: "cascade" }),
    matchScore: numeric("match_score").notNull(),
    computedAt: timestamp("computed_at").notNull().defaultNow(),
  },
  (table) => [
    index("recipe_ingredient_matches_ingredient_idx").on(
      table.recipeIngredientId
    ),
  ]
);
