import type {
  Category,
  Order,
  OrderStatus,
  Product,
  StoreSettings,
} from "./commerce";
import { defaultStoreSettings, seedCategories, seedProducts } from "./seed";
import { getSupabaseBrowser } from "./supabase/client";
import {
  parseCategory,
  parseOrder,
  parseProduct,
  parseStoreSettings,
  productToRow,
} from "./supabase/mappers";

export type Unsubscribe = () => void;

export {
  parseCategory,
  parseOrder,
  parseProduct,
  parseStoreSettings,
} from "./supabase/mappers";

function db() {
  return getSupabaseBrowser();
}

function subscribeTable(
  table: string,
  reload: () => void,
): Unsubscribe {
  const channel = db()
    .channel(`wanas-${table}-${Math.random().toString(36).slice(2, 8)}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table },
      () => reload(),
    )
    .subscribe();
  return () => {
    void db().removeChannel(channel);
  };
}

export async function loadStoreSettings(): Promise<StoreSettings> {
  try {
    const { data, error } = await db()
      .from("store_settings")
      .select("data")
      .eq("id", "store")
      .maybeSingle();
    if (error || !data) return defaultStoreSettings();
    return parseStoreSettings(data.data);
  } catch {
    return defaultStoreSettings();
  }
}

export async function saveStoreSettings(settings: StoreSettings) {
  const { error } = await db()
    .from("store_settings")
    .upsert({
      id: "store",
      data: settings,
      updated_at: Date.now(),
    });
  if (error) throw error;
}

export function subscribeStoreSettings(
  onData: (settings: StoreSettings) => void,
): Unsubscribe {
  const reload = () => {
    void loadStoreSettings().then(onData);
  };
  reload();
  return subscribeTable("store_settings", reload);
}

export async function loadProducts(opts?: {
  activeOnly?: boolean;
}): Promise<Product[]> {
  try {
    let query = db().from("products").select("*");
    if (opts?.activeOnly) query = query.eq("status", "active");
    const { data, error } = await query;
    if (error) throw error;
    const rows = (data || []).map((row) =>
      parseProduct(String(row.id), row as Record<string, unknown>),
    );
    if (rows.length === 0) {
      return opts?.activeOnly
        ? seedProducts().filter((p) => p.status === "active")
        : seedProducts();
    }
    return rows.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return opts?.activeOnly
      ? seedProducts().filter((p) => p.status === "active")
      : seedProducts();
  }
}

export async function loadProductBySlug(slug: string): Promise<Product | null> {
  const products = await loadProducts({ activeOnly: true });
  return products.find((p) => p.slug === slug) || null;
}

export async function loadProductById(id: string): Promise<Product | null> {
  try {
    const { data, error } = await db()
      .from("products")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error || !data) {
      return seedProducts().find((p) => p.id === id) || null;
    }
    return parseProduct(String(data.id), data as Record<string, unknown>);
  } catch {
    return seedProducts().find((p) => p.id === id) || null;
  }
}

export function subscribeProducts(
  onData: (products: Product[]) => void,
  opts?: { activeOnly?: boolean },
): Unsubscribe {
  const reload = () => {
    void loadProducts(opts).then(onData);
  };
  reload();
  return subscribeTable("products", reload);
}

export async function saveProduct(product: Product) {
  const row = {
    ...productToRow(product),
    updated_at: Date.now(),
  };
  const { error } = await db().from("products").upsert(row);
  if (error) throw error;
}

export async function deleteProduct(id: string) {
  const { error } = await db().from("products").delete().eq("id", id);
  if (error) throw error;
}

export async function loadCategories(): Promise<Category[]> {
  try {
    const { data, error } = await db().from("categories").select("*");
    if (error) throw error;
    const rows = (data || []).map((row) =>
      parseCategory(String(row.id), row as Record<string, unknown>),
    );
    if (rows.length === 0) return seedCategories();
    return rows.sort((a, b) => a.sort - b.sort);
  } catch {
    return seedCategories();
  }
}

export function subscribeCategories(
  onData: (categories: Category[]) => void,
): Unsubscribe {
  const reload = () => {
    void loadCategories().then(onData);
  };
  reload();
  return subscribeTable("categories", reload);
}

export async function saveCategory(category: Category) {
  const { error } = await db().from("categories").upsert({
    id: category.id,
    name: category.name,
    slug: category.slug,
    sort: category.sort,
    visible: category.visible,
  });
  if (error) throw error;
}

export async function deleteCategory(id: string) {
  const { error } = await db().from("categories").delete().eq("id", id);
  if (error) throw error;
}

export function subscribeOrders(onData: (orders: Order[]) => void): Unsubscribe {
  const reload = () => {
    void (async () => {
      try {
        const { data, error } = await db()
          .from("orders")
          .select("*")
          .order("created_at", { ascending: false });
        if (error) throw error;
        onData(
          (data || []).map((row) =>
            parseOrder(String(row.id), row as Record<string, unknown>),
          ),
        );
      } catch {
        onData([]);
      }
    })();
  };
  reload();
  return subscribeTable("orders", reload);
}

export async function loadOrder(id: string): Promise<Order | null> {
  try {
    const { data, error } = await db()
      .from("orders")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error || !data) return null;
    return parseOrder(String(data.id), data as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function updateOrderStatus(id: string, status: OrderStatus) {
  const { error } = await db()
    .from("orders")
    .update({ status })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteOrder(id: string) {
  const { error } = await db().from("orders").delete().eq("id", id);
  if (error) throw error;
}

export async function seedCatalogIfEmpty() {
  try {
    const { count: productCount } = await db()
      .from("products")
      .select("*", { count: "exact", head: true });
    if (!productCount) {
      await Promise.all(seedProducts().map((p) => saveProduct(p)));
    }
    const { count: categoryCount } = await db()
      .from("categories")
      .select("*", { count: "exact", head: true });
    if (!categoryCount) {
      await Promise.all(seedCategories().map((c) => saveCategory(c)));
    }
    const { data: store } = await db()
      .from("store_settings")
      .select("id")
      .eq("id", "store")
      .maybeSingle();
    if (!store) {
      await saveStoreSettings(defaultStoreSettings());
    }
  } catch (error) {
    console.warn("[wanas] seedCatalogIfEmpty failed", error);
  }
}
