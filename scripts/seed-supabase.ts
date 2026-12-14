/**
 * Seed catalog from lib/seed.ts into Supabase.
 * Usage: npx tsx --env-file=.env.local scripts/seed-supabase.ts
 */
import { createClient } from "@supabase/supabase-js";
import { defaultStoreSettings, seedCategories, seedProducts } from "../lib/seed";
import { productToRow } from "../lib/supabase/mappers";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error("Need NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function main() {
  const { error: storeError } = await supabase.from("store_settings").upsert({
    id: "store",
    data: defaultStoreSettings(),
    updated_at: Date.now(),
  });
  if (storeError) throw storeError;

  const categories = seedCategories().map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    sort: c.sort,
    visible: c.visible,
  }));
  const { error: catError } = await supabase.from("categories").upsert(categories);
  if (catError) throw catError;

  const products = seedProducts().map(productToRow);
  const { error: prodError } = await supabase.from("products").upsert(products);
  if (prodError) throw prodError;

  console.log(
    `Seeded store_settings, ${categories.length} categories, ${products.length} products.`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
