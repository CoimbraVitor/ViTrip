import { NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/infrastructure/supabase/admin";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { executeAccountDeletionRequest } from "./helpers";

export const maxDuration = 30;

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();

  const result = await executeAccountDeletionRequest(request, {
    async getAuthenticatedUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      return user ? { id: user.id } : null;
    },
    isAdminConfigured: isSupabaseAdminConfigured,
    getAdminClient: createSupabaseAdminClient,
    async signOutCurrentSession() {
      await supabase.auth.signOut();
    },
  });

  return NextResponse.json(result.body, { status: result.status });
}
