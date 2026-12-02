import { createClient } from "npm:@supabase/supabase-js@2.119.2";

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...cors, "Content-Type": "application/json" } });

// Cliente con permisos totales: solo se usa dentro de estas funciones, nunca en el navegador.
export const admin = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

export const sitio = () => Deno.env.get("SITIO_URL") ?? "https://lowcostimpresiones.vercel.app";
// El cliente vuelve de Mercado Pago al mismo dominio desde el que pagó (así conserva la sesión).
const ORIGENES = ["https://lowcostimpresiones.com", "https://www.lowcostimpresiones.com", "https://lowcostimpresiones.vercel.app"];
export const sitioDe = (req: Request) => {
  const o = req.headers.get("origin") ?? "";
  return ORIGENES.includes(o) || /^https:\/\/frontend-pdfs-[a-z0-9-]+\.vercel\.app$/.test(o) ? o : sitio();
};
export const tokenMp = () => Deno.env.get("MP_ACCESS_TOKEN") ?? "";

// Crea la preferencia de Checkout Pro de Mercado Pago para un pedido.
export async function crearPreferenciaMp(pedido: { id: number; numero: number; total: number }, email: string, base = sitio()) {
  const vence = new Date(Date.now() + 24 * 3600_000).toISOString();
  const r = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: { Authorization: `Bearer ${tokenMp()}`, "Content-Type": "application/json", "X-Idempotency-Key": `pedido-${pedido.id}-${Date.now()}` },
    body: JSON.stringify({
      items: [{ id: String(pedido.numero), title: `Impresiones Low Cost - Pedido #${pedido.numero}`, quantity: 1, unit_price: Number(pedido.total), currency_id: "ARS" }],
      payer: { email },
      external_reference: String(pedido.id),
      back_urls: {
        success: `${base}/pago?pedido=${pedido.numero}`,
        pending: `${base}/pago?pedido=${pedido.numero}`,
        failure: `${base}/pago?pedido=${pedido.numero}`,
      },
      auto_return: "approved",
      notification_url: `${Deno.env.get("SUPABASE_URL")}/functions/v1/mp-webhook`,
      statement_descriptor: "IMPRESIONES LOWCOST",
      // Sin efectivo (Rapipago / Pago Fácil): tarda en acreditarse y el pedido se cancela a las 24 hs.
      payment_methods: { excluded_payment_types: [{ id: "ticket" }, { id: "atm" }] },
      expires: true,
      expiration_date_to: vence,
    }),
  });
  const d = await r.json();
  if (!r.ok) throw new Error(`Mercado Pago: ${d.message ?? r.status}`);
  return d.init_point as string;
}

// Envía un email con Resend (si está configurado).
export async function enviarEmail(para: string, asunto: string, html: string, texto: string) {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return;
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: Deno.env.get("EMAIL_FROM") ?? "Impresiones Low Cost <avisos@lowcostimpresiones.com>", to: para, subject: asunto, html, text: texto }),
  }).catch((e) => console.error("email", e));
}
