import type {
  Category,
  Order,
  OrderStatus,
  Product,
  StoreSettings,
} from "../commerce";
import { defaultStoreSettings } from "../seed";

function asCopy(value: unknown, fallback = { ar: "", en: "" }) {
  if (!value || typeof value !== "object") return fallback;
  const row = value as Record<string, unknown>;
  return {
    ar: typeof row.ar === "string" ? row.ar : fallback.ar,
    en: typeof row.en === "string" ? row.en : fallback.en,
  };
}

export function parseProduct(id: string, raw: Record<string, unknown>): Product {
  const compareAt =
    raw.compareAtPrice === undefined || raw.compareAtPrice === null
      ? raw.compare_at_price === undefined || raw.compare_at_price === null
        ? undefined
        : Number(raw.compare_at_price) || undefined
      : Number(raw.compareAtPrice) || undefined;
  return {
    id,
    name: asCopy(raw.name),
    slug: String(raw.slug || id),
    description: asCopy(raw.description),
    price: Number(raw.price) || 0,
    ...(compareAt !== undefined ? { compareAtPrice: compareAt } : {}),
    images: Array.isArray(raw.images)
      ? raw.images.map(String).filter(Boolean)
      : ["/assets/logo.jpeg"],
    categoryIds: Array.isArray(raw.categoryIds)
      ? raw.categoryIds.map(String)
      : Array.isArray(raw.category_ids)
        ? raw.category_ids.map(String)
        : [],
    stock: Number(raw.stock) || 0,
    status: raw.status === "draft" ? "draft" : "active",
    tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
    featured: Boolean(raw.featured),
    createdAt: Number(raw.createdAt ?? raw.created_at) || Date.now(),
    updatedAt: Number(raw.updatedAt ?? raw.updated_at) || Date.now(),
  };
}

export function productToRow(product: Product) {
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    price: product.price,
    compare_at_price: product.compareAtPrice ?? null,
    images: product.images,
    category_ids: product.categoryIds,
    stock: product.stock,
    status: product.status,
    tags: product.tags,
    featured: product.featured,
    created_at: product.createdAt,
    updated_at: product.updatedAt,
  };
}

export function parseCategory(
  id: string,
  raw: Record<string, unknown>,
): Category {
  return {
    id,
    name: asCopy(raw.name),
    slug: String(raw.slug || id),
    sort: Number(raw.sort) || 0,
    visible: raw.visible !== false,
  };
}

export function parseOrder(id: string, raw: Record<string, unknown>): Order {
  const items = Array.isArray(raw.items) ? raw.items : [];
  const customer = (raw.customer || {}) as Record<string, unknown>;
  const totals = (raw.totals || {}) as Record<string, unknown>;
  const paymentMethod =
    raw.paymentMethod ?? raw.payment_method;
  return {
    id,
    number: String(raw.number || id),
    items: items.map((item) => {
      const row = (item || {}) as Record<string, unknown>;
      return {
        productId: String(row.productId || ""),
        name: asCopy(row.name),
        price: Number(row.price) || 0,
        qty: Number(row.qty) || 1,
        image: String(row.image || "/assets/logo.jpeg"),
      };
    }),
    customer: {
      name: String(customer.name || ""),
      phone: String(customer.phone || ""),
      city: String(customer.city || ""),
      address: String(customer.address || ""),
      notes: String(customer.notes || ""),
    },
    fulfillment: raw.fulfillment === "pickup" ? "pickup" : "delivery",
    paymentMethod:
      paymentMethod === "instapay" || paymentMethod === "whatsapp"
        ? paymentMethod
        : "cod",
    status: ([
      "new",
      "confirmed",
      "preparing",
      "shipped",
      "done",
      "cancelled",
    ].includes(String(raw.status))
      ? String(raw.status)
      : "new") as OrderStatus,
    totals: {
      subtotal: Number(totals.subtotal) || 0,
      shipping: Number(totals.shipping) || 0,
      total: Number(totals.total) || 0,
    },
    lang: raw.lang === "en" ? "en" : "ar",
    createdAt: Number(raw.createdAt ?? raw.created_at) || Date.now(),
  };
}

export function parseStoreSettings(raw: unknown): StoreSettings {
  const base = defaultStoreSettings();
  if (!raw || typeof raw !== "object") return base;
  const data = raw as Record<string, unknown>;
  const brand = (data.brand || {}) as Record<string, unknown>;
  const phones = (data.phones || {}) as Record<string, unknown>;
  const seo = (data.seo || {}) as Record<string, unknown>;
  const shipping = (data.shipping || {}) as Record<string, unknown>;
  const instapay = (data.instapay || {}) as Record<string, unknown>;
  const cod = (data.cod || {}) as Record<string, unknown>;
  const whatsappCheckout = (data.whatsappCheckout || {}) as Record<
    string,
    unknown
  >;
  const hero = (data.hero || {}) as Record<string, unknown>;
  return {
    brand: {
      name: asCopy(brand.name, base.brand.name),
      tagline: asCopy(brand.tagline, base.brand.tagline),
      logo: String(brand.logo || base.brand.logo),
    },
    phones: {
      primary: String(phones.primary || base.phones.primary),
      whatsapp: String(phones.whatsapp || base.phones.whatsapp),
    },
    seo: {
      title: String(seo.title || base.seo.title),
      description: String(seo.description || base.seo.description),
    },
    shipping: {
      flatFee: Number(shipping.flatFee ?? base.shipping.flatFee),
      freeOver: Number(shipping.freeOver ?? base.shipping.freeOver),
      enabled: shipping.enabled !== false,
    },
    instapay: {
      enabled: instapay.enabled !== false,
      number: String(instapay.number || base.instapay.number),
      instructions: asCopy(instapay.instructions, base.instapay.instructions),
    },
    cod: {
      enabled: cod.enabled !== false,
      note: asCopy(cod.note, base.cod.note),
    },
    whatsappCheckout: {
      enabled: whatsappCheckout.enabled !== false,
    },
    featuredProductIds: Array.isArray(data.featuredProductIds)
      ? data.featuredProductIds.map(String)
      : base.featuredProductIds,
    hero: {
      eyebrow: asCopy(hero.eyebrow, base.hero.eyebrow),
      title: asCopy(hero.title, base.hero.title),
      subtitle: asCopy(hero.subtitle, base.hero.subtitle),
      cta: asCopy(hero.cta, base.hero.cta),
      image: String(hero.image || base.hero.image),
    },
    footerNote: asCopy(data.footerNote, base.footerNote),
  };
}
