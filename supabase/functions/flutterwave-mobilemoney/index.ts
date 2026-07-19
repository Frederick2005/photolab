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
    const secretKey = Deno.env.get("FLUTTERWAVE_SECRET_KEY");
    if (!secretKey) {
      return new Response(
        JSON.stringify({ error: "Flutterwave is not configured. Add FLUTTERWAVE_SECRET_KEY as an edge function secret." }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing auth header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData.user) {
      return new Response(JSON.stringify({ error: "Invalid session" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const user = userData.user;

    const body = await req.json();
    const { items, origin, phone, provider, email, name, shippingAddress } = body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return new Response(JSON.stringify({ error: "No items in order" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!phone || !provider) {
      return new Response(JSON.stringify({ error: "Phone number and provider are required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const subtotalUsd = items.reduce((s: number, i: any) => s + i.unitPrice * i.quantity, 0);

    // Convert USD to UGX (prices are stored in USD, Flutterwave charges in UGX)
    const USD_TO_UGX_RATE = 3800;
    const subtotalUgx = Math.round(subtotalUsd * USD_TO_UGX_RATE);

    // Create order record
    const { data: order } = await supabase
      .from("orders")
      .insert({
        user_id: user.id,
        status: "pending",
        subtotal: subtotalUsd,
        tax: 0,
        shipping: 0,
        total: subtotalUsd,
        shipping_address: shippingAddress || null,
        payment_provider: provider === "mtn" ? "flutterwave_mtn" : "flutterwave_airtel",
      })
      .select("id")
      .single();

    const orderId = order?.id;

    // Insert order items
    if (orderId) {
      for (const item of items) {
        await supabase.from("order_items").insert({
          order_id: orderId,
          photo_id: item.photoId,
          product_type: item.productType,
          license: item.license || null,
          quantity: item.quantity,
          unit_price: item.unitPrice,
          total_price: item.unitPrice * item.quantity,
        });
      }
    }

    // Build Flutterwave charge payload for mobile money (Uganda/MTN/Airtel)
    const txRef = `PHOTOHUB-${orderId?.slice(0, 8) || Date.now()}`;
    const network = provider === "mtn" ? "MTN" : "AIRTEL";

    const payload: any = {
      amount: subtotalUgx,
      currency: "UGX",
      tx_ref: txRef,
      email: email || user.email,
      phone_number: phone,
      network: network,
      fullname: name || user.email,
      redirect_url: `${origin || supabaseUrl}/account?status=success`,
      customizations: {
        title: "Oscar's PhotoHub",
        description: `Order #${orderId?.slice(0, 8) || ""}`,
      },
      meta: {
        order_id: orderId || "",
        user_id: user.id,
        provider: provider,
      },
    };

    const flwResponse = await fetch("https://api.flutterwave.com/v3/charges?type=mobile_money_uganda", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const flwData = await flwResponse.json();

    if (flwData.status !== "success") {
      if (orderId) {
        await supabase.from("orders").update({ status: "failed" }).eq("id", orderId);
      }
      return new Response(
        JSON.stringify({ error: flwData.message || "Mobile money charge failed" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Store the Flutterwave transaction reference
    if (orderId) {
      await supabase.from("orders").update({ mobile_money_ref: txRef }).eq("id", orderId);
    }

    return new Response(
      JSON.stringify({
        txRef,
        orderId,
        flwResponse: flwData,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
