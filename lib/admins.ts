import { isOwnerEmail } from "./owner";
import { getSupabaseBrowser } from "./supabase/client";

export type AdminRole = "owner" | "admin";

export type DashboardAdmin = {
  uid: string;
  email: string;
  role: AdminRole;
  createdBy: string;
  createdAt: Date | null;
  lastSeenAt: Date | null;
};

export function roleOfEmail(email: string): AdminRole {
  return isOwnerEmail(email) ? "owner" : "admin";
}

export function roleLabel(role: AdminRole) {
  return role === "owner" ? "مالك" : "مشرف";
}

export function roleDescription(role: AdminRole) {
  return role === "owner"
    ? "السجل، حذف المستخدمين، إعدادات الاحتفاظ، وكل صلاحيات المشرف"
    : "تعديل الموقع، الإحصائيات، رفع الصور، وإضافة مستخدمين";
}

export async function touchCurrentAdmin(uid: string, email: string) {
  const supabase = getSupabaseBrowser();
  const role = roleOfEmail(email);
  const normalized = email.trim().toLowerCase();

  if (role === "owner") {
    const { error } = await supabase.from("admins").upsert({
      uid,
      email: normalized,
      role,
      created_by: normalized,
      last_seen_at: new Date().toISOString(),
    });
    if (error) throw error;
    return "ok" as const;
  }

  const { data, error: readError } = await supabase
    .from("admins")
    .select("uid")
    .eq("uid", uid)
    .maybeSingle();
  if (readError || !data) return "removed" as const;

  const { error } = await supabase
    .from("admins")
    .update({
      email: normalized,
      role: "admin",
      last_seen_at: new Date().toISOString(),
    })
    .eq("uid", uid);
  if (error) return "removed" as const;
  return "ok" as const;
}

export function subscribeAdminPresence(
  uid: string,
  onExists: (exists: boolean) => void,
  onError?: (error: Error) => void,
) {
  const supabase = getSupabaseBrowser();
  const reload = () => {
    void supabase
      .from("admins")
      .select("uid")
      .eq("uid", uid)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) {
          onError?.(new Error(error.message));
          onExists(false);
          return;
        }
        onExists(Boolean(data));
      });
  };
  reload();
  const channel = supabase
    .channel(`admin-presence-${uid}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "admins", filter: `uid=eq.${uid}` },
      () => reload(),
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

export function subscribeAdmins(
  onData: (rows: DashboardAdmin[]) => void,
  onError?: (error: Error) => void,
) {
  const supabase = getSupabaseBrowser();
  const reload = () => {
    void supabase
      .from("admins")
      .select("*")
      .then(({ data, error }) => {
        if (error) {
          onError?.(new Error(error.message));
          return;
        }
        const rows = (data || [])
          .map((item) => {
            const email = String(item.email ?? "");
            return {
              uid: String(item.uid),
              email,
              role: roleOfEmail(email),
              createdBy: String(item.created_by ?? ""),
              createdAt: item.created_at ? new Date(String(item.created_at)) : null,
              lastSeenAt: item.last_seen_at
                ? new Date(String(item.last_seen_at))
                : null,
            };
          })
          .sort((a, b) => {
            if (a.role !== b.role) return a.role === "owner" ? -1 : 1;
            return a.email.localeCompare(b.email);
          });
        onData(rows);
      });
  };
  reload();
  const channel = supabase
    .channel("admins-list")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "admins" },
      () => reload(),
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}
