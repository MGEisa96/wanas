/**
 * Import products/categories/orders JSON export into Supabase.
 *
 * Expected file shape (scripts/data/firestore-export.json):
 * {
 *   "products": [{ id, name, slug, ...compareAtPrice, categoryIds, createdAt, updatedAt }],
 *   "categories": [...],
 *   "orders": [...],
 *   "store": { ...StoreSettings }
 * }
 *
 * Usage: node --env-file=.env.local scripts/import-catalog.mjs scripts/data/firestore-export.json
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const file = process.argv[2];

if (!url || !key) {
  console.error("Need NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}
if (!file) {
  console.error("Usage: node --env-file=.env.local scripts/import-catalog.mjs <export.json>");
  process.exit(1);
}

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const dump = JSON.parse(readFileSync(file, "utf8"));

function productRow(p) {
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description,
    price: p.price,
    compare_at_price: p.compareAtPrice ?? null,
    images: p.images || [],
    category_ids: p.categoryIds || [],
    stock: p.stock ?? 0,
    status: p.status === "draft" ? "draft" : "active",
    tags: p.tags || [],
    featured: Boolean(p.featured),
    created_at: p.createdAt || Date.now(),
    updated_at: p.updatedAt || Date.now(),
  };
}

function orderRow(o) {
  return {
    id: o.id,
    number: o.number,
    items: o.items,
    customer: o.customer,
    fulfillment: o.fulfillment,
    payment_method: o.paymentMethod,
    status: o.status,
    totals: o.totals,
    lang: o.lang || "ar",
    created_at: o.createdAt || Date.now(),
  };
}

async function main() {
  if (dump.store) {
    const { error } = await supabase.from("store_settings").upsert({
      id: "store",
      data: dump.store,
      updated_at: Date.now(),
    });
    if (error) throw error;
    console.log("store_settings ok");
  }

  if (Array.isArray(dump.categories) && dump.categories.length) {
    const rows = dump.categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      sort: c.sort ?? 0,
      visible: c.visible !== false,
    }));
    const { error } = await supabase.from("categories").upsert(rows);
    if (error) throw error;
    console.log(`categories: ${rows.length}`);
  }

  if (Array.isArray(dump.products) && dump.products.length) {
    const rows = dump.products.map(productRow);
    const chunk = 50;
    for (let i = 0; i < rows.length; i += chunk) {
      const { error } = await supabase
        .from("products")
        .upsert(rows.slice(i, i + chunk));
      if (error) throw error;
    }
    console.log(`products: ${rows.length}`);
  }

  if (Array.isArray(dump.orders) && dump.orders.length) {
    const rows = dump.orders.map(orderRow);
    const chunk = 50;
    for (let i = 0; i < rows.length; i += chunk) {
      const { error } = await supabase
        .from("orders")
        .upsert(rows.slice(i, i + chunk));
      if (error) throw error;
    }
    console.log(`orders: ${rows.length}`);
  }

  console.log("Import complete.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
