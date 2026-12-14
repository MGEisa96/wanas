"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

export type CartLine = {
  productId: string;
  qty: number;
};

type CartContextValue = {
  lines: CartLine[];
  count: number;
  ready: boolean;
  add: (productId: string, qty?: number) => void;
  setQty: (productId: string, qty: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
};

const STORAGE_KEY = "wanas-cart";
const CartContext = createContext<CartContextValue | null>(null);
const EMPTY_LINES: CartLine[] = [];
const listeners = new Set<() => void>();

let cachedRaw: string | null | undefined = undefined;
let cachedLines: CartLine[] = EMPTY_LINES;

function parseLines(raw: string | null): CartLine[] {
  if (!raw) return EMPTY_LINES;
  try {
    const parsed = JSON.parse(raw) as CartLine[];
    if (!Array.isArray(parsed)) return EMPTY_LINES;
    const next = parsed
      .map((line) => ({
        productId: String(line.productId || ""),
        qty: Math.max(1, Math.min(99, Math.floor(Number(line.qty) || 1))),
      }))
      .filter((line) => line.productId);
    return next.length ? next : EMPTY_LINES;
  } catch {
    return EMPTY_LINES;
  }
}

function readLines(): CartLine[] {
  if (typeof window === "undefined") return EMPTY_LINES;
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === cachedRaw) return cachedLines;
  cachedRaw = raw;
  cachedLines = parseLines(raw);
  return cachedLines;
}

function writeLines(lines: CartLine[]) {
  const next = lines.length ? lines : EMPTY_LINES;
  const raw = JSON.stringify(next);
  cachedRaw = raw;
  cachedLines = next;
  localStorage.setItem(STORAGE_KEY, raw);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    cachedRaw = undefined;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const subscribeHydrated = () => () => undefined;

export function CartProvider({ children }: { children: ReactNode }) {
  const lines = useSyncExternalStore(subscribe, readLines, () => EMPTY_LINES);
  const ready = useSyncExternalStore(
    subscribeHydrated,
    () => true,
    () => false,
  );

  const add = useCallback((productId: string, qty = 1) => {
    const current = readLines();
    const existing = current.find((line) => line.productId === productId);
    if (existing) {
      writeLines(
        current.map((line) =>
          line.productId === productId
            ? { ...line, qty: Math.min(99, line.qty + qty) }
            : line,
        ),
      );
      return;
    }
    writeLines([
      ...current,
      { productId, qty: Math.min(99, Math.max(1, qty)) },
    ]);
  }, []);

  const setQty = useCallback((productId: string, qty: number) => {
    const next = Math.floor(qty);
    const current = readLines();
    if (next < 1) {
      writeLines(current.filter((line) => line.productId !== productId));
      return;
    }
    writeLines(
      current.map((line) =>
        line.productId === productId
          ? { ...line, qty: Math.min(99, next) }
          : line,
      ),
    );
  }, []);

  const remove = useCallback((productId: string) => {
    writeLines(readLines().filter((line) => line.productId !== productId));
  }, []);

  const clear = useCallback(() => writeLines([]), []);

  const value = useMemo(
    () => ({
      lines,
      count: lines.reduce((sum, line) => sum + line.qty, 0),
      ready,
      add,
      setQty,
      remove,
      clear,
    }),
    [lines, ready, add, setQty, remove, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
