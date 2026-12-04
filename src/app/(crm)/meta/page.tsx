import { createClient } from "@/lib/supabase/server";
import { decryptSecret, maskSecret } from "@/lib/crypto";
import { MetaClient } from "@/components/meta/meta-client";
import type { MetaAccount, MetaCampaignStat } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function MetaPage() {
  const supabase = createClient();

  const [accountsRes, statsRes] = await Promise.all([
    supabase
      .from("meta_accounts")
      .select("id, name, page_id, ad_account_id, access_token, connected_at, last_synced_at")
      .order("connected_at", { ascending: false }),
    supabase
      .from("meta_campaign_stats")
      .select("*")
      .order("date", { ascending: false }),
  ]);

  const accounts: MetaAccount[] = (accountsRes.data || []).map((acc) => {
    let masked = "••••••••";
    try {
      masked = maskSecret(decryptSecret(acc.access_token));
    } catch {
      masked = "••••••••";
    }
    return {
      id: acc.id,
      name: acc.name,
      page_id: acc.page_id,
      ad_account_id: acc.ad_account_id,
      masked_token: masked,
      connected_at: acc.connected_at,
      last_synced_at: acc.last_synced_at,
    };
  });

  return (
    <MetaClient
      initialAccounts={accounts}
      initialStats={(statsRes.data as MetaCampaignStat[]) ?? []}
    />
  );
}
