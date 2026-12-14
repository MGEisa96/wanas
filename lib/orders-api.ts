import {
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
} from "firebase/firestore";
import { getFirebaseDb } from "./firebase";
import {
  ORDERS_COLLECTION,
  PRODUCTS_COLLECTION,
  STORE_DOC,
  shippingForSubtotal,
  type Fulfillment,
  type Order,
  type OrderItem,
  type PaymentMethod,
  type Product,
  type StoreSettings,
} from "./commerce";
import { parseProduct, parseStoreSettings } from "./commerce-store";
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

function newOrderId() {
  return `ord_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function orderNumber() {
  const stamp = new Date();
  const y = stamp.getFullYear().toString().slice(-2);
  const m = String(stamp.getMonth() + 1).padStart(2, "0");
  const d = String(stamp.getDate()).padStart(2, "0");
  const r = Math.floor(Math.random() * 900 + 100);
  return `W${y}${m}${d}-${r}`;
}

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

async function readStore(): Promise<StoreSettings> {
  try {
    const snap = await getDoc(doc(getFirebaseDb(), ...STORE_DOC));
    if (!snap.exists()) return defaultStoreSettings();
    return parseStoreSettings(snap.data());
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

  const id = newOrderId();
  const number = orderNumber();
  const createdAt = Date.now();
  const lang = input.lang === "en" ? "en" : "ar";
  const city = String(input.customer.city ?? "").trim();
  const address = String(input.customer.address ?? "").trim();
  const notes = String(input.customer.notes ?? "").trim().slice(0, 500);

  try {
    return await runTransaction(getFirebaseDb(), async (tx) => {
      const productSnaps = new Map<
        string,
        { ref: ReturnType<typeof doc>; product: Product }
      >();

      for (const productId of ids) {
        const ref = doc(getFirebaseDb(), PRODUCTS_COLLECTION, productId);
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error("product_unavailable");
        const product = parseProduct(
          snap.id,
          snap.data() as Record<string, unknown>,
        );
        if (product.status !== "active") throw new Error("product_unavailable");
        productSnaps.set(productId, { ref, product });
      }

      const lineItems: OrderItem[] = [];
      for (const productId of ids) {
        const qty = qtyByProduct.get(productId) || 0;
        const row = productSnaps.get(productId);
        if (!row) throw new Error("product_unavailable");
        if (row.product.stock < qty) throw new Error("out_of_stock");
        lineItems.push({
          productId: row.product.id,
          name: row.product.name,
          price: row.product.price,
          qty,
          image: row.product.images[0] || "/assets/logo.jpeg",
        });
      }

      const subtotal = lineItems.reduce(
        (sum, item) => sum + item.price * item.qty,
        0,
      );
      const shipping = shippingForSubtotal(settings, subtotal, fulfillment);
      const order: Order = {
        id,
        number,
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
        createdAt,
      };

      tx.set(doc(getFirebaseDb(), ORDERS_COLLECTION, id), order);

      const updatedAt = Date.now();
      for (const item of lineItems) {
        const row = productSnaps.get(item.productId);
        if (!row) continue;
        const nextStock = row.product.stock - item.qty;
        // Only stock + updatedAt — required by isStockOnlyDecrement rules.
        tx.set(
          row.ref,
          { stock: nextStock, updatedAt },
          { merge: true },
        );
      }

      return order;
    });
  } catch (error) {
    if (error instanceof Error && CLIENT_ORDER_ERRORS.has(error.message)) {
      throw error;
    }
    // Local demo without Firebase: still return a built order object.
    if (process.env.NODE_ENV !== "production") {
      console.warn("[wanas] order transaction failed; demo fallback", error);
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
        id,
        number,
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
        createdAt,
      };
    }
    console.error("[wanas] order transaction failed", error);
    throw new Error("order_failed");
  }
}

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

export async function listActiveProductsServer(): Promise<Product[]> {
  try {
    const snap = await getDocs(collection(getFirebaseDb(), PRODUCTS_COLLECTION));
    const rows = snap.docs
      .map((item) =>
        parseProduct(item.id, item.data() as Record<string, unknown>),
      )
      .filter((p) => p.status === "active");
    if (rows.length) return rows;
  } catch {
    /* fall through */
  }
  const { seedProducts } = await import("./seed");
  return seedProducts().filter((p) => p.status === "active");
}
