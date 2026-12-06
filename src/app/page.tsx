import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/infrastructure/supabase/config";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";

export default async function HomePage() {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      redirect("/trips");
    }
  }
  redirect("/login");
}
