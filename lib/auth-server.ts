import { isOwnerEmail, OWNER_EMAIL } from "./owner";
import { createAnonServerClient, createServiceClient } from "./supabase/server";

export { OWNER_EMAIL, isOwnerEmail };

export type AuthUser = {
  localId: string;
  email?: string;
  token: string;
};

export async function requireFirebaseUser(
  request: Request,
): Promise<AuthUser | null> {
  // Kept name for call-site compatibility; validates Supabase JWT.
  return requireSupabaseUser(request);
}

export async function requireSupabaseUser(
  request: Request,
): Promise<AuthUser | null> {
  const header = request.headers.get("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return null;

  try {
    const { data, error } = await createAnonServerClient().auth.getUser(token);
    if (error || !data.user) return null;
    return {
      localId: data.user.id,
      email: data.user.email,
      token,
    };
  } catch {
    return null;
  }
}

export async function requireDashboardStaff(request: Request) {
  const user = await requireSupabaseUser(request);
  if (!user) return null;
  if (isOwnerEmail(user.email)) return user;

  try {
    const { data, error } = await createServiceClient()
      .from("admins")
      .select("uid")
      .eq("uid", user.localId)
      .maybeSingle();
    if (error || !data) return null;
    return user;
  } catch {
    return null;
  }
}

export async function requireDashboardOwner(request: Request) {
  const user = await requireDashboardStaff(request);
  if (!user || !isOwnerEmail(user.email)) return null;
  return user;
}
