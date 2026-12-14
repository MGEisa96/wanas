import { getSupabaseBrowser } from "./supabase/client";

export const AUDIT_COLLECTION = "audit_logs";
export const DEFAULT_AUDIT_RETENTION_DAYS = 7;
export const MIN_AUDIT_RETENTION_DAYS = 1;
export const MAX_AUDIT_RETENTION_DAYS = 365;

export type AuditAction =
  | "content.save"
  | "admin.create"
  | "admin.remove"
  | "admin.password"
  | "application.delete";

export type AuditLog = {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: AuditAction;
  summary: string;
  details: string[];
  createdAt: Date | null;
};

function parseAuditAction(value: unknown): AuditAction {
  if (
    value === "admin.create" ||
    value === "admin.remove" ||
    value === "admin.password" ||
    value === "application.delete" ||
    value === "content.save"
  ) {
    return value;
  }
  return "content.save";
}

export function clampAuditRetentionDays(value: number) {
  if (!Number.isFinite(value)) return DEFAULT_AUDIT_RETENTION_DAYS;
  return Math.min(
    MAX_AUDIT_RETENTION_DAYS,
    Math.max(MIN_AUDIT_RETENTION_DAYS, Math.round(value)),
  );
}

export async function saveAuditRetentionDays(days: number) {
  const retentionDays = clampAuditRetentionDays(days);
  const { error } = await getSupabaseBrowser()
    .from("audit_settings")
    .upsert({ id: "default", retention_days: retentionDays });
  if (error) throw error;
  return retentionDays;
}

export function subscribeAuditRetentionDays(
  onData: (days: number) => void,
  onError?: (error: Error) => void,
) {
  const supabase = getSupabaseBrowser();
  const reload = () => {
    void supabase
      .from("audit_settings")
      .select("retention_days")
      .eq("id", "default")
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) {
          onError?.(new Error(error.message));
          return;
        }
        onData(
          clampAuditRetentionDays(
            Number(data?.retention_days) || DEFAULT_AUDIT_RETENTION_DAYS,
          ),
        );
      });
  };
  reload();
  const channel = supabase
    .channel("audit-settings")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "audit_settings" },
      () => reload(),
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

export async function writeAuditLog(input: {
  action: AuditAction;
  summary: string;
  details?: string[];
}) {
  const supabase = getSupabaseBrowser();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  const { error } = await supabase.from("audit_logs").insert({
    actor_uid: user.id,
    actor_email: user.email || "",
    action: input.action,
    summary: input.summary,
    details: input.details || [],
  });
  if (error) console.warn("[wanas] audit log failed", error);
}

export function subscribeAuditLogs(
  onData: (rows: AuditLog[]) => void,
  onError?: (error: Error) => void,
) {
  const supabase = getSupabaseBrowser();
  const reload = () => {
    void supabase
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data, error }) => {
        if (error) {
          onError?.(new Error(error.message));
          return;
        }
        onData(
          (data || []).map((item) => ({
            id: String(item.id),
            actorUid: String(item.actor_uid || ""),
            actorEmail: String(item.actor_email || ""),
            action: parseAuditAction(item.action),
            summary: String(item.summary || ""),
            details: Array.isArray(item.details)
              ? item.details.map(String)
              : [],
            createdAt: item.created_at
              ? new Date(String(item.created_at))
              : null,
          })),
        );
      });
  };
  reload();
  const channel = supabase
    .channel("audit-logs")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "audit_logs" },
      () => reload(),
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

export async function purgeExpiredAuditLogs() {
  const { data } = await getSupabaseBrowser()
    .from("audit_settings")
    .select("retention_days")
    .eq("id", "default")
    .maybeSingle();
  const days = clampAuditRetentionDays(
    Number(data?.retention_days) || DEFAULT_AUDIT_RETENTION_DAYS,
  );
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  await getSupabaseBrowser()
    .from("audit_logs")
    .delete()
    .lt("created_at", cutoff);
}
