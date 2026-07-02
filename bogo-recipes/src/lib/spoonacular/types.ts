export interface SpoonacularComplexSearchResult {
  id: number;
}

export interface SpoonacularComplexSearchResponse {
  results: SpoonacularComplexSearchResult[];
  totalResults: number;
}

export interface SpoonacularIngredient {
  id: number;
  name: string;
  amount: number;
  unit: string;
}

export interface SpoonacularRecipeInformation {
  id: number;
  title: string;
  image?: string;
  readyInMinutes?: number;
  servings?: number;
  sourceUrl?: string;
  cuisines?: string[];
  diets?: string[];
  extendedIngredients?: SpoonacularIngredient[];
}
