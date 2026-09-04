import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Authentication required" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData.user) {
      return new Response(JSON.stringify({ error: "Invalid session" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = userData.user.id;

    const url = new URL(req.url);
    const orderItemId = url.searchParams.get("order_item_id");
    if (!orderItemId) {
      return new Response(JSON.stringify({ error: "Missing order_item_id" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch the order item with its order and photo
    const { data: orderItem, error: itemError } = await supabase
      .from("order_items")
      .select(`
        id, order_id, photo_id, product_type,
        orders ( id, status, user_id ),
        photos ( id, title, image_url, file_url )
      `)
      .eq("id", orderItemId)
      .maybeSingle();

    if (itemError || !orderItem) {
      return new Response(JSON.stringify({ error: "Order item not found" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const order = (orderItem as any).orders;
    if (!order || order.user_id !== userId) {
      return new Response(JSON.stringify({ error: "Access denied" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (order.status !== "paid") {
      return new Response(JSON.stringify({ error: "Payment not confirmed" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if ((orderItem as any).product_type !== "digital") {
      return new Response(JSON.stringify({ error: "Not a digital product" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const photo = (orderItem as any).photos;
    const downloadUrl = photo?.file_url || photo?.image_url;
    if (!downloadUrl) {
      return new Response(JSON.stringify({ error: "Download file not available" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Log the download
    await supabase.from("download_log").insert({
      order_item_id: orderItem.id,
      user_id: userId,
    });

    // Fetch the file and stream it to the user with a content-disposition header
    const fileRes = await fetch(downloadUrl);
    if (!fileRes.ok) {
      return new Response(JSON.stringify({ error: "Failed to fetch download file" }), {
        status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Stream the file straight through rather than buffering it into memory
    // with arrayBuffer() — matters once files are large, high-res originals
    // rather than small demo images, and avoids the edge function's memory
    // limit becoming a scalability ceiling.
    const contentType = fileRes.headers.get("content-type") || "application/octet-stream";
    const contentLength = fileRes.headers.get("content-length");
    const filename = `${photo.title?.replace(/[^a-zA-Z0-9]/g, "_") || "download"}.jpg`;

    return new Response(fileRes.body, {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": contentType,
        ...(contentLength ? { "Content-Length": contentLength } : {}),
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
