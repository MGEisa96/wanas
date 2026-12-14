import {
  shippingForSubtotal,
  type Fulfillment,
  type Order,
  type OrderItem,
  type PaymentMethod,
  type Product,
  type StoreSettings,
} from "./commerce";
import { parseProduct, parseStoreSettings } from "./supabase/mappers";
import { createAnonServerClient } from "./supabase/server";
import { isValidEgyptMobile, normalizeEgyptMobile } from "./phone";
import { defaultStoreSettings } from "./seed";

export type PlaceOrderInput = {
  items: Array<{ productId: string; qty: number }>;
  customer: {
    name: string;
    phone: string;
    city: string;
    address: string;
    notes: string;
  };
  fulfillment: Fulfillment;
  paymentMethod: PaymentMethod;
  lang: "ar" | "en";
};

const CLIENT_ORDER_ERRORS = new Set([
  "invalid_payload",
  "empty_cart",
  "invalid_name",
  "invalid_phone",
  "invalid_address",
  "invalid_qty",
  "product_unavailable",
  "out_of_stock",
]);

function assertPlaceOrderInput(input: PlaceOrderInput) {
  if (!input || typeof input !== "object") {
    throw new Error("invalid_payload");
  }
  if (!input.customer || typeof input.customer !== "object") {
    throw new Error("invalid_payload");
  }
  if (!Array.isArray(input.items)) {
    throw new Error("empty_cart");
  }
  if (input.items.length === 0) {
    throw new Error("empty_cart");
  }
}

function mapRpcError(message: string): Error {
  for (const code of CLIENT_ORDER_ERRORS) {
    if (message.includes(code)) return new Error(code);
  }
  return new Error("order_failed");
}

async function readStore(): Promise<StoreSettings> {
  try {
    const { data, error } = await createAnonServerClient()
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

export async function placeOrder(input: PlaceOrderInput): Promise<Order> {
  assertPlaceOrderInput(input);

  const name = String(input.customer.name ?? "").trim();
  const phone = normalizeEgyptMobile(String(input.customer.phone ?? ""));
  if (!name || name.length > 120) throw new Error("invalid_name");
  if (!isValidEgyptMobile(phone)) {
    throw new Error("invalid_phone");
  }

  const qtyByProduct = new Map<string, number>();
  for (const line of input.items) {
    if (!line || typeof line !== "object") throw new Error("invalid_payload");
    const productId = String(line.productId ?? "").trim();
    if (!productId) throw new Error("product_unavailable");
    const qty = Math.floor(Number(line.qty) || 0);
    if (qty < 1 || qty > 99) throw new Error("invalid_qty");
    qtyByProduct.set(productId, (qtyByProduct.get(productId) || 0) + qty);
  }
  for (const qty of qtyByProduct.values()) {
    if (qty > 99) throw new Error("invalid_qty");
  }

  const settings = await readStore();
  const ids = [...qtyByProduct.keys()];

  const fulfillment: Fulfillment =
    input.fulfillment === "pickup" ? "pickup" : "delivery";
  if (fulfillment === "delivery") {
    const city = String(input.customer.city ?? "").trim();
    const address = String(input.customer.address ?? "").trim();
    if (!city || !address) throw new Error("invalid_address");
  }

  let paymentMethod: PaymentMethod = "cod";
  if (input.paymentMethod === "instapay" && settings.instapay.enabled) {
    paymentMethod = "instapay";
  } else if (
    input.paymentMethod === "whatsapp" &&
    settings.whatsappCheckout.enabled
  ) {
    paymentMethod = "whatsapp";
  } else if (input.paymentMethod === "cod" && settings.cod.enabled) {
    paymentMethod = "cod";
  } else if (settings.whatsappCheckout.enabled) {
    paymentMethod = "whatsapp";
  } else if (settings.cod.enabled) {
    paymentMethod = "cod";
  } else if (settings.instapay.enabled) {
    paymentMethod = "instapay";
  }

  const city = String(input.customer.city ?? "").trim();
  const address = String(input.customer.address ?? "").trim();
  const notes = String(input.customer.notes ?? "").trim().slice(0, 500);
  const lang = input.lang === "en" ? "en" : "ar";

  const payload = {
    items: [...qtyByProduct.entries()].map(([productId, qty]) => ({
      productId,
      qty,
    })),
    customer: { name, phone, city, address, notes },
    fulfillment,
    paymentMethod,
    lang,
  };

  try {
    const { data, error } = await createAnonServerClient().rpc("place_order", {
      payload,
    });
    if (error) throw mapRpcError(error.message);
    if (!data || typeof data !== "object") throw new Error("order_failed");
    const row = data as Record<string, unknown>;
    return {
      id: String(row.id),
      number: String(row.number),
      items: (Array.isArray(row.items) ? row.items : []) as OrderItem[],
      customer: {
        name,
        phone,
        city,
        address,
        notes,
      },
      fulfillment,
      paymentMethod: (row.paymentMethod as PaymentMethod) || paymentMethod,
      status: "new",
      totals: {
        subtotal: Number((row.totals as { subtotal?: number })?.subtotal) || 0,
        shipping: Number((row.totals as { shipping?: number })?.shipping) || 0,
        total: Number((row.totals as { total?: number })?.total) || 0,
      },
      lang,
      createdAt: Number(row.createdAt) || Date.now(),
    };
  } catch (error) {
    if (error instanceof Error && CLIENT_ORDER_ERRORS.has(error.message)) {
      throw error;
    }
    if (process.env.NODE_ENV !== "production") {
      console.warn("[wanas] order RPC failed; demo fallback", error);
      const { seedProducts } = await import("./seed");
      const seedMap = new Map(seedProducts().map((p) => [p.id, p]));
      const lineItems: OrderItem[] = [];
      for (const productId of ids) {
        const qty = qtyByProduct.get(productId) || 0;
        const product = seedMap.get(productId);
        if (!product || product.status !== "active") {
          throw new Error("product_unavailable");
        }
        if (product.stock < qty) throw new Error("out_of_stock");
        lineItems.push({
          productId: product.id,
          name: product.name,
          price: product.price,
          qty,
          image: product.images[0] || "/assets/logo.jpeg",
        });
      }
      const subtotal = lineItems.reduce(
        (sum, item) => sum + item.price * item.qty,
        0,
      );
      const shipping = shippingForSubtotal(settings, subtotal, fulfillment);
      return {
        id: `ord_demo_${Date.now().toString(36)}`,
        number: `W-DEMO`,
        items: lineItems,
        customer: { name, phone, city, address, notes },
        fulfillment,
        paymentMethod,
        status: "new",
        totals: {
          subtotal,
          shipping,
          total: subtotal + shipping,
        },
        lang,
        createdAt: Date.now(),
      };
    }
    console.error("[wanas] order RPC failed", error);
    throw error instanceof Error ? error : new Error("order_failed");
  }
}

export async function listActiveProductsServer(): Promise<Product[]> {
  try {
    const { data, error } = await createAnonServerClient()
      .from("products")
      .select("*")
      .eq("status", "active");
    if (error) throw error;
    const rows = (data || []).map((row) =>
      parseProduct(String(row.id), row as Record<string, unknown>),
    );
    if (rows.length) return rows;
  } catch {
    /* fall through */
  }
  const { seedProducts } = await import("./seed");
  return seedProducts().filter((p) => p.status === "active");
}
