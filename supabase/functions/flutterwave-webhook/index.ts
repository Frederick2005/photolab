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
        JSON.stringify({ error: "Flutterwave is not configured." }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const secretHash = Deno.env.get("FLUTTERWAVE_WEBHOOK_HASH");
    if (!secretHash) {
      return new Response(JSON.stringify({ error: "Webhook is not configured" }), {
        status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Flutterwave sends the configured static hash verbatim in `verif-hash`.
    const incomingHash = req.headers.get("verif-hash");
    if (!incomingHash || incomingHash !== secretHash) {
      return new Response(JSON.stringify({ error: "Invalid signature" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const event = body?.event;
    const data = body?.data;

    if (!event || !data) {
      return new Response(
        JSON.stringify({ error: "Invalid webhook payload" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (event !== "charge.completed" || data.status !== "successful") {
      return new Response(
        JSON.stringify({ received: true, message: "Event ignored" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const txRef = data.tx_ref as string;
    if (!txRef) {
      return new Response(
        JSON.stringify({ error: "Missing transaction reference" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const flwVerifyUrl = `https://api.flutterwave.com/v3/transactions/${data.id}/verify`;
    const verifyRes = await fetch(flwVerifyUrl, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
    });

    const verifyData = await verifyRes.json();

    if (verifyData.status !== "success" || verifyData.data?.status !== "successful") {
      return new Response(
        JSON.stringify({ error: "Transaction verification failed" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("id, status, total, user_id, charged_amount, charged_currency")
      .eq("mobile_money_ref", txRef)
      .maybeSingle();

    if (orderError || !order) {
      return new Response(
        JSON.stringify({ error: "Order not found for this transaction" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Defense in depth: confirm the amount Flutterwave actually verified as
    // paid matches what we expected to charge for this order. This won't
    // catch a forged unitPrice on its own (that's fixed server-side at
    // order-creation time now), but it does catch any tampering between
    // charge creation and webhook delivery, and guards against a stale/
    // mismatched charged_amount getting silently accepted.
    if (
      order.charged_amount == null ||
      !order.charged_currency ||
      Math.abs(Number(verifyData.data?.amount) - Number(order.charged_amount)) > 1 ||
      verifyData.data?.currency !== order.charged_currency
    ) {
      console.error(`Amount mismatch for order ${order.id}: expected ${order.charged_amount} ${order.charged_currency}, verified ${verifyData.data?.amount} ${verifyData.data?.currency}`);
      return new Response(
        JSON.stringify({ error: "Payment amount does not match order" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (order.status === "pending") {
      await supabase
        .from("orders")
        .update({ status: "paid", updated_at: new Date().toISOString() })
        .eq("id", order.id);

      // Fetch order items for the email
      const { data: orderItems } = await supabase
        .from("order_items")
        .select(`
          quantity, unit_price, total_price, product_type, license,
          photos ( title, photographer )
        `)
        .eq("order_id", order.id);

      // Fetch user email
      const { data: userRecord } = await supabase.auth.admin.getUserById(order.user_id);
      const userEmail = userRecord?.user?.email;

      if (userEmail && orderItems) {
        const itemsHtml = (orderItems as any[]).map((item: any) => {
          const photo = item.photos;
          return `<tr>
            <td style="padding:8px;border-bottom:1px solid #eee;">${photo?.title || 'Untitled'} ${photo?.photographer ? '— ' + photo.photographer : ''}</td>
            <td style="padding:8px;border-bottom:1px solid #eee; text-transform:capitalize;">${item.product_type}${item.license ? ' · ' + item.license : ''}</td>
            <td style="padding:8px;border-bottom:1px solid #eee;">${item.quantity}</td>
            <td style="padding:8px;border-bottom:1px solid #eee; text-align:right;">$${item.total_price.toFixed(2)}</td>
          </tr>`;
        }).join('');

        const emailHtml = `<!DOCTYPE html><html><body style="font-family:Helvetica,Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;color:#333;">
          <h1 style="font-size:24px;margin-bottom:8px;">Payment Confirmed</h1>
          <p style="color:#666;font-size:14px;">Thank you for your purchase from Oscar's PhotoHub.</p>
          <p style="color:#666;font-size:14px;">Your order <strong>#${order.id.slice(0, 8)}</strong> has been confirmed and paid.</p>
          <table style="width:100%;border-collapse:collapse;margin:20px 0;font-size:14px;">
            <thead><tr style="text-align:left;color:#999;font-size:12px;text-transform:uppercase;">
              <th style="padding:8px;border-bottom:2px solid #eee;">Item</th>
              <th style="padding:8px;border-bottom:2px solid #eee;">Type</th>
              <th style="padding:8px;border-bottom:2px solid #eee;">Qty</th>
              <th style="padding:8px;border-bottom:2px solid #eee;text-align:right;">Price</th>
            </tr></thead>
            <tbody>${itemsHtml}</tbody>
          </table>
          <div style="text-align:right;font-size:18px;font-weight:bold;margin-top:12px;">Total: $${order.total.toFixed(2)}</div>
          <p style="color:#666;font-size:14px;margin-top:24px;">
            Digital downloads are available in your account under the Downloads tab.
            Print orders will be shipped to the address provided.
          </p>
          <a href="${supabaseUrl.replace('.supabase.co', '')}/account" style="display:inline-block;margin-top:16px;padding:12px 28px;background:#111;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">View Your Orders</a>
          <p style="color:#999;font-size:12px;margin-top:32px;">Oscar's PhotoHub — Fine Art Photography</p>
        </body></html>`;

        // Send email via Supabase auth admin (uses built-in email service)
        // Alternatively, we could use Resend or another email provider
        // For now, we store the receipt in the database for the user to see
        try {
          await fetch(`${supabaseUrl}/auth/v1/admin/send`, {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${supabaseServiceKey}`,
              "Content-Type": "application/json",
              "apikey": supabaseServiceKey,
            },
            body: JSON.stringify({
              to: userEmail,
              subject: `Order #${order.id.slice(0, 8)} — Payment Confirmed`,
              html: emailHtml,
            }),
          });
        } catch (emailErr) {
          console.error("Failed to send confirmation email:", emailErr);
        }
      }
    }

    return new Response(
      JSON.stringify({ received: true, order_id: order.id, status: "paid" }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
