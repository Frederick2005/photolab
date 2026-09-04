import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

// Digital license premiums are a fixed business rule (not yet admin-editable
// in the DB), so we mirror the frontend's LICENSE_OPTS here as the source of
// truth for pricing. If license pricing ever becomes admin-configurable, move
// this into a `license_options` table and look it up alongside frames/sizes.
const LICENSE_PREMIUMS: Record<string, number> = {
  personal: 0,
  commercial: 149,
  editorial: 49,
};

const MAX_QUANTITY_PER_ITEM = 20;
const MAX_ITEMS_PER_ORDER = 50;

async function getUsdToUgxRate(secretKey: string): Promise<number> {
  try {
    const res = await fetch("https://api.flutterwave.com/v3/rates?from=USD&to=UGX&amount=1", {
      headers: { "Authorization": `Bearer ${secretKey}` },
    });
    const data = await res.json();
    if (data.status === "success" && data.data?.rate) {
      return Math.round(data.data.rate);
    }
  } catch {
    // fall through to static fallback rate
  }
  return 3800;
}

type ClientItem = {
  photoId: string;
  productType: 'digital' | 'print';
  frameId?: string;
  sizeId?: string;
  license?: string;
  quantity: number;
};

type PricedItem = {
  photoId: string;
  productType: 'digital' | 'print';
  frameId: string | null;
  sizeId: string | null;
  license: string | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  title: string;
  photographer: string;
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
    const user = userData.user;

    const body = await req.json();
    // NOTE: we intentionally only read photoId/productType/frameId/sizeId/
    // license/quantity from the client. Any unitPrice/title/etc the client
    // sends is ignored for pricing purposes — see the price recomputation
    // below. This is the fix for a prior vulnerability where the client's
    // self-reported unitPrice was trusted directly.
    const { items, origin, phone, provider, email, name, shippingAddress } = body as {
      items: ClientItem[];
      origin?: string;
      phone?: string;
      provider?: string;
      email?: string;
      name?: string;
      shippingAddress?: unknown;
    };

    if (!items || !Array.isArray(items) || items.length === 0) {
      return new Response(JSON.stringify({ error: "No items in order" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (items.length > MAX_ITEMS_PER_ORDER) {
      return new Response(JSON.stringify({ error: "Too many items in order" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    for (const item of items) {
      if (!item.photoId || !item.productType) {
        return new Response(JSON.stringify({ error: "Each item requires photoId and productType" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (item.productType !== 'digital' && item.productType !== 'print') {
        return new Response(JSON.stringify({ error: "Invalid productType" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_QUANTITY_PER_ITEM) {
        return new Response(JSON.stringify({ error: "Invalid quantity" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    if (!phone || !provider) {
      return new Response(JSON.stringify({ error: "Phone number and provider are required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (provider !== 'mtn' && provider !== 'airtel') {
      return new Response(JSON.stringify({ error: "Invalid provider" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── Server-side price recomputation ──────────────────────────────────
    // Fetch every referenced photo, frame, and size from the database and
    // build the order strictly from those authoritative rows. Nothing about
    // price is ever taken from the request body.
    const photoIds = [...new Set(items.map((i) => i.photoId))];
    const frameIds = [...new Set(items.map((i) => i.frameId).filter((v): v is string => !!v))];
    const sizeIds = [...new Set(items.map((i) => i.sizeId).filter((v): v is string => !!v))];

    const [photosRes, framesRes, sizesRes] = await Promise.all([
      supabase.from('photos').select('id, title, photographer, price_digital, price_print, download_available, print_available, edition_size, edition_sold').in('id', photoIds),
      frameIds.length ? supabase.from('frames').select('id, price_modifier').in('id', frameIds) : Promise.resolve({ data: [] as { id: string; price_modifier: number }[] }),
      sizeIds.length ? supabase.from('print_sizes').select('id, price_modifier').in('id', sizeIds) : Promise.resolve({ data: [] as { id: string; price_modifier: number }[] }),
    ]);

    const photoMap = new Map((photosRes.data || []).map((p) => [p.id, p]));
    const frameMap = new Map((framesRes.data || []).map((f) => [f.id, f]));
    const sizeMap = new Map((sizesRes.data || []).map((s) => [s.id, s]));

    const pricedItems: PricedItem[] = [];
    for (const item of items) {
      const photo = photoMap.get(item.photoId);
      if (!photo) {
        return new Response(JSON.stringify({ error: `Photo ${item.photoId} not found` }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (item.productType === 'digital') {
        if (!photo.download_available) {
          return new Response(JSON.stringify({ error: `"${photo.title}" is not available as a digital download` }), {
            status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        const license = item.license && LICENSE_PREMIUMS[item.license] !== undefined ? item.license : 'personal';
        const unitPrice = Number(photo.price_digital) + LICENSE_PREMIUMS[license];
        pricedItems.push({
          photoId: photo.id, productType: 'digital', frameId: null, sizeId: null, license,
          quantity: item.quantity, unitPrice, totalPrice: unitPrice * item.quantity,
          title: photo.title, photographer: photo.photographer,
        });
      } else {
        if (!photo.print_available) {
          return new Response(JSON.stringify({ error: `"${photo.title}" is not available as a print` }), {
            status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        if (photo.edition_size != null && (photo.edition_sold ?? 0) + item.quantity > photo.edition_size) {
          return new Response(JSON.stringify({ error: `"${photo.title}" limited edition is sold out or insufficient remaining` }), {
            status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        const frame = item.frameId ? frameMap.get(item.frameId) : undefined;
        const size = item.sizeId ? sizeMap.get(item.sizeId) : undefined;
        if (item.frameId && !frame) {
          return new Response(JSON.stringify({ error: "Invalid frame selection" }), {
            status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        if (item.sizeId && !size) {
          return new Response(JSON.stringify({ error: "Invalid size selection" }), {
            status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        const unitPrice = Number(photo.price_print) + Number(frame?.price_modifier || 0) + Number(size?.price_modifier || 0);
        pricedItems.push({
          photoId: photo.id, productType: 'print', frameId: frame?.id ?? null, sizeId: size?.id ?? null, license: null,
          quantity: item.quantity, unitPrice, totalPrice: unitPrice * item.quantity,
          title: photo.title, photographer: photo.photographer,
        });
      }
    }

    const subtotalUsd = pricedItems.reduce((s, i) => s + i.totalPrice, 0);
    if (subtotalUsd <= 0) {
      return new Response(JSON.stringify({ error: "Order total must be greater than zero" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const rate = await getUsdToUgxRate(secretKey);
    const subtotalUgx = Math.round(subtotalUsd * rate);
    const txRef = `PHOTOHUB-${crypto.randomUUID()}-${Date.now()}`;

    const { data: order, error: orderInsertError } = await supabase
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
        mobile_money_ref: txRef,
        charged_amount: subtotalUgx,
        charged_currency: "UGX",
      })
      .select("id")
      .single();

    if (orderInsertError || !order) {
      return new Response(JSON.stringify({ error: "Failed to create order" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const orderId = order.id;

    // Bulk insert — single round trip rather than one insert per item, and
    // easier to reason about failure: if this fails, the order stays
    // 'pending' with no items and is simply abandoned/ignorable.
    const { error: itemsInsertError } = await supabase.from("order_items").insert(
      pricedItems.map((i) => ({
        order_id: orderId,
        photo_id: i.photoId,
        product_type: i.productType,
        frame_id: i.frameId,
        size_id: i.sizeId,
        license: i.license,
        quantity: i.quantity,
        unit_price: i.unitPrice,
        total_price: i.totalPrice,
      }))
    );

    if (itemsInsertError) {
      await supabase.from("orders").update({ status: "cancelled" }).eq("id", orderId);
      return new Response(JSON.stringify({ error: "Failed to create order items" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const network = provider === "mtn" ? "MTN" : "AIRTEL";

    const payload = {
      amount: subtotalUgx,
      currency: "UGX",
      tx_ref: txRef,
      email: email || user.email,
      phone_number: phone,
      network,
      fullname: name || user.email,
      redirect_url: `${origin || supabaseUrl}/checkout?order=${orderId}`,
      customizations: {
        title: "Oscar's PhotoHub",
        description: `Order #${orderId.slice(0, 8)}`,
      },
      meta: {
        order_id: orderId,
        user_id: user.id,
        provider,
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
      await supabase.from("orders").update({ status: "failed" }).eq("id", orderId);
      return new Response(
        JSON.stringify({ error: flwData.message || "Mobile money charge failed" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ txRef, orderId, rate, flwResponse: flwData }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("flutterwave-mobilemoney error:", err);
    return new Response(
      JSON.stringify({ error: "Checkout failed. Please try again." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
