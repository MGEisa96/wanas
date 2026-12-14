import { NextResponse } from "next/server";
import { placeOrder, type PlaceOrderInput } from "@/lib/orders-api";

const CLIENT_ERRORS = new Set([
  "invalid_payload",
  "empty_cart",
  "invalid_name",
  "invalid_phone",
  "invalid_address",
  "invalid_qty",
  "product_unavailable",
  "out_of_stock",
]);

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
  }

  try {
    const order = await placeOrder(body as PlaceOrderInput);
    return NextResponse.json({ order });
  } catch (error) {
    const code = error instanceof Error ? error.message : "order_failed";
    if (CLIENT_ERRORS.has(code)) {
      return NextResponse.json({ error: code }, { status: 400 });
    }
    console.error("[wanas] placeOrder failed", error);
    return NextResponse.json({ error: "order_failed" }, { status: 500 });
  }
}
