import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export async function requireAdminPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/admin/login");

  const { data: admin, error: adminError } = await supabase
    .from("admin_users")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  let allowed = !!admin;
  if (!allowed && user.email) {
    const { data: byEmail } = await supabase
      .from("admin_users")
      .select("id")
      .eq("email", user.email)
      .maybeSingle();
    allowed = !!byEmail;
  }

  if (!allowed) {
    console.error("admin check failed", adminError);
    await supabase.auth.signOut();
    redirect("/admin/login?error=not_admin");
  }

  return { supabase, user };
}
