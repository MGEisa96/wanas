import { getSupabaseBrowser } from "./supabase/client";

export type SessionUser = {
  uid: string;
  email: string | null;
};

export async function getAccessToken(forceRefresh = false): Promise<string | null> {
  const supabase = getSupabaseBrowser();
  if (forceRefresh) {
    const { data } = await supabase.auth.refreshSession();
    return data.session?.access_token ?? null;
  }
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function signOutDashboard() {
  await getSupabaseBrowser().auth.signOut();
}
