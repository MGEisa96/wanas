import {
  requireDashboardOwner,
  requireDashboardStaff,
} from "@/lib/auth-server";
import { isOwnerEmail } from "@/lib/owner";
import { createServiceClient } from "@/lib/supabase/server";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const actor = await requireDashboardStaff(request);
  if (!actor) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let admin;
  try {
    admin = createServiceClient();
  } catch {
    return Response.json({ error: "Supabase is not configured" }, { status: 500 });
  }

  const body = (await request.json()) as { email?: string; password?: string };
  const email = body.email?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";

  if (isOwnerEmail(email)) {
    return Response.json(
      { error: "البريد ده خاص بالمالك ومينفعش يتسجل كمشرف" },
      { status: 400 },
    );
  }
  if (!EMAIL_RE.test(email)) {
    return Response.json({ error: "البريد غير صحيح" }, { status: 400 });
  }
  if (password.length < 8) {
    return Response.json(
      { error: "كلمة السر لازم 8 حروف على الأقل" },
      { status: 400 },
    );
  }

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (error || !data.user) {
    const message = error?.message || "";
    if (/already|registered|exists/i.test(message)) {
      return Response.json({ error: "البريد مسجّل قبل كده" }, { status: 409 });
    }
    return Response.json(
      { error: message || "فشل إنشاء المستخدم" },
      { status: 400 },
    );
  }

  const createdEmail = (data.user.email ?? email).toLowerCase();
  const createdBy = (actor.email ?? actor.localId).toLowerCase();
  const { error: adminError } = await admin.from("admins").insert({
    uid: data.user.id,
    email: createdEmail,
    role: "admin",
    created_by: createdBy,
  });

  if (adminError) {
    await admin.auth.admin.deleteUser(data.user.id).catch(() => undefined);
    return Response.json(
      {
        error:
          "الحساب اتعمل لكن تسجيله في القائمة فشل. حاول تاني.",
      },
      { status: 500 },
    );
  }

  return Response.json({
    uid: data.user.id,
    email: createdEmail,
    createdBy,
  });
}

export async function DELETE(request: Request) {
  const actor = await requireDashboardOwner(request);
  if (!actor) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let admin;
  try {
    admin = createServiceClient();
  } catch {
    return Response.json({ error: "Supabase is not configured" }, { status: 500 });
  }

  const body = (await request.json()) as { uid?: string };
  const uid = body.uid?.trim() ?? "";
  if (!uid) {
    return Response.json({ error: "Missing uid" }, { status: 400 });
  }
  if (uid === actor.localId) {
    return Response.json({ error: "مينفعش تشيل حسابك" }, { status: 400 });
  }

  const { data: row, error: readError } = await admin
    .from("admins")
    .select("email")
    .eq("uid", uid)
    .maybeSingle();
  if (readError || !row) {
    return Response.json({ error: "المستخدم غير موجود" }, { status: 404 });
  }
  const email = String(row.email ?? "");
  if (isOwnerEmail(email)) {
    return Response.json({ error: "مينفعش تشيل حساب المالك" }, { status: 400 });
  }

  const { error: delError } = await admin.from("admins").delete().eq("uid", uid);
  if (delError) {
    return Response.json({ error: "فشل حذف المستخدم" }, { status: 400 });
  }

  // BUG-010: also delete Auth user
  await admin.auth.admin.deleteUser(uid).catch((error) => {
    console.warn("[wanas] auth delete failed after admin row removal", error);
  });

  return Response.json({ uid, email });
}
