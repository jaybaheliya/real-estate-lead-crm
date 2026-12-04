import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { decryptSecret, encryptSecret, maskSecret } from "@/lib/crypto";

const ConnectAccountSchema = z.object({
  name: z.string().min(2),
  page_id: z.string().min(3),
  ad_account_id: z.string().min(3),
  access_token: z.string().min(10),
});

export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("meta_accounts")
    .select("id, name, page_id, ad_account_id, access_token, connected_at, last_synced_at")
    .order("connected_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const sanitized = (data || []).map((acc) => {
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

  return NextResponse.json({ accounts: sanitized });
}

export async function POST(request: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = ConnectAccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please fill in valid Meta Page & Ad Account details." },
      { status: 400 }
    );
  }

  const encryptedToken = encryptSecret(parsed.data.access_token.trim());

  const { data, error } = await supabase
    .from("meta_accounts")
    .upsert(
      {
        name: parsed.data.name.trim(),
        page_id: parsed.data.page_id.trim(),
        ad_account_id: parsed.data.ad_account_id.trim(),
        access_token: encryptedToken,
      },
      { onConflict: "page_id" }
    )
    .select("id, name, page_id, ad_account_id, connected_at, last_synced_at")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    account: {
      ...data,
      masked_token: maskSecret(parsed.data.access_token.trim()),
    },
  });
}

export async function DELETE(request: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing account id" }, { status: 400 });
  }

  const { error } = await supabase.from("meta_accounts").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true });
}
