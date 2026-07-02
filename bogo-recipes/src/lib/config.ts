import { z } from "zod";

const envSchema = z.object({
  SPOONACULAR_API_KEY: z.string().min(1, "SPOONACULAR_API_KEY is required"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
});

export const env = envSchema.parse({
  SPOONACULAR_API_KEY: process.env.SPOONACULAR_API_KEY,
  DATABASE_URL: process.env.DATABASE_URL,
});
