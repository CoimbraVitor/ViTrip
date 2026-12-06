import { redirect } from "next/navigation";
import { getUserAiKeyStatus } from "@/infrastructure/ai/resolve-ai-config";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseUserSettingsRepository } from "@/infrastructure/supabase/user-settings-repository";
import { signOutAction } from "@/app/login/actions";
import { AppHeader } from "@/components/layout/AppHeader";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { ByokSettingsForm } from "@/components/settings/ByokSettingsForm";

export default async function SettingsPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const repo = new SupabaseUserSettingsRepository(supabase);
  const status = await getUserAiKeyStatus(repo, user.id, user.email);

  return (
    <div className="min-h-screen bg-[var(--vitrip-bg)]">
      <AppHeader
        mode="auth"
        userEmail={user.email}
        signOutAction={signOutAction}
      />
      <main
        id="main-content"
        className="mx-auto max-w-4xl px-4 py-6 pb-24 md:pb-16"
      >
        <ByokSettingsForm status={status} />
      </main>
      <MobileBottomNav />
    </div>
  );
}
