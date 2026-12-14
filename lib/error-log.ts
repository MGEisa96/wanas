import { createAnonServerClient } from "./supabase/server";
import { getSupabaseBrowser } from "./supabase/client";

export const ERROR_LOG_COLLECTION = "error_logs";
export const ERROR_LOG_RETENTION_DAYS = 14;

export type ErrorSource = "server" | "client" | "api";

export type ErrorLog = {
  id: string;
  message: string;
  stack: string;
  source: ErrorSource;
  path: string;
  status: number;
  digest: string;
  createdAt: Date | null;
};

export type ErrorReport = {
  message: string;
  stack?: string;
  source: ErrorSource;
  path?: string;
  status?: number;
  digest?: string;
};

const recent = new Map<string, number>();
let windowStart = 0;
let windowCount = 0;

function clip(value: unknown, max: number) {
  return String(value ?? "").trim().slice(0, max);
}

function sourceOf(value: unknown): ErrorSource {
  if (value === "server" || value === "client" || value === "api") return value;
  return "client";
}

function shouldSkip(message: string, path: string) {
  const text = `${message} ${path}`.toLowerCase();
  if (!message) return true;
  if (path.startsWith("/api/errors")) return true;
  if (text.includes("chrome-extension://")) return true;
  if (message === "Script error.") return true;
  if (message.includes("ResizeObserver loop")) return true;
  return false;
}

function limited() {
  const now = Date.now();
  if (now - windowStart > 60_000) {
    windowStart = now;
    windowCount = 0;
  }
  windowCount += 1;
  return windowCount > 40;
}

function deduped(key: string) {
  const now = Date.now();
  for (const [item, seen] of recent) {
    if (now - seen > 60_000) recent.delete(item);
  }
  if (recent.has(key)) return true;
  recent.set(key, now);
  return false;
}

export async function recordError(report: ErrorReport) {
  const message = clip(report.message, 700);
  const path = clip(report.path, 350) || "/";
  if (shouldSkip(message, path) || limited()) return;
  if (deduped(`${report.source}|${path}|${message}|${report.status || 0}`)) return;

  console.error("[wanas-error]", {
    message,
    path,
    source: report.source,
    status: report.status || 0,
  });

  try {
    await createAnonServerClient().from("error_logs").insert({
      payload: {
        message,
        stack: clip(report.stack, 2400),
        source: sourceOf(report.source),
        path,
        status: Number(report.status) || 0,
        digest: clip(report.digest, 100),
      },
    });
  } catch {
    /* keep the page working even if logging fails */
  }
}

export function subscribeErrorLogs(
  onData: (rows: ErrorLog[]) => void,
  onError?: (error: Error) => void,
) {
  const supabase = getSupabaseBrowser();
  const reload = () => {
    void supabase
      .from("error_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(80)
      .then(({ data, error }) => {
        if (error) {
          onError?.(new Error(error.message));
          return;
        }
        onData(
          (data || []).map((item) => {
            const payload = (item.payload || {}) as Record<string, unknown>;
            return {
              id: String(item.id),
              message: String(payload.message ?? ""),
              stack: String(payload.stack ?? ""),
              source: sourceOf(payload.source),
              path: String(payload.path ?? ""),
              status: Number(payload.status) || 0,
              digest: String(payload.digest ?? ""),
              createdAt: item.created_at
                ? new Date(String(item.created_at))
                : null,
            };
          }),
        );
      });
  };
  reload();
  const channel = supabase
    .channel("error-logs")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "error_logs" },
      () => reload(),
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

export async function purgeExpiredErrorLogs() {
  const cutoff = new Date(
    Date.now() - ERROR_LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();
  await getSupabaseBrowser()
    .from("error_logs")
    .delete()
    .lt("created_at", cutoff);
}

export async function deleteErrorLog(id: string) {
  const { error } = await getSupabaseBrowser()
    .from("error_logs")
    .delete()
    .eq("id", id);
  if (error) throw error;
}
