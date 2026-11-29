// Aviso de Mercado Pago: consulta el pago directamente a la API de Mercado Pago (no confía en el aviso)
// y, si está aprobado por el importe correcto, pasa el pedido a "pendiente" (entra a la cola de impresión).
import { admin, enviarEmail, json, tokenMp } from "../_shared/comun.ts";

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

async function firmaValida(req: Request, dataId: string) {
  const secreto = Deno.env.get("MP_WEBHOOK_SECRET");
  if (!secreto) return true; // sin secreto configurado se confía en la consulta a la API de Mercado Pago
  const firma = req.headers.get("x-signature") ?? "";
  const ts = firma.match(/ts=([^,]+)/)?.[1]; const v1 = firma.match(/v1=([^,]+)/)?.[1];
  if (!ts || !v1) return false;
  const manifiesto = `id:${dataId.toLowerCase()};request-id:${req.headers.get("x-request-id") ?? ""};ts:${ts};`;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(manifiesto)));
  return Array.from(sig).map((b) => b.toString(16).padStart(2, "0")).join("") === v1;
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* algunos avisos vienen sin cuerpo */ }
  const tipo = (body.type ?? url.searchParams.get("type") ?? url.searchParams.get("topic")) as string;
  const pagoId = String((body.data as { id?: string })?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "");
  if (tipo !== "payment" || !pagoId) return json({ ok: true });
  if (!(await firmaValida(req, pagoId))) return json({ error: "firma inválida" }, 401);

  const r = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(pagoId)}`, { headers: { Authorization: `Bearer ${tokenMp()}` } });
  if (!r.ok) return json({ error: "pago no encontrado" }, 200);
  const pago = await r.json();
  const db = admin();
  const { data: pedido } = await db.from("orders").select("id,numero,total,estado,user_id,profiles(nombre,email)").eq("id", Number(pago.external_reference)).single();
  if (!pedido) return json({ ok: true });

  if (pago.status === "approved" && Number(pago.transaction_amount) + 0.5 >= Number(pedido.total) && pedido.estado === "esperando_pago") {
    const { data: actualizado } = await db.from("orders").update({
      estado: "pendiente", pagado_at: new Date().toISOString(), pago_id: String(pago.id),
      pago_detalle: { metodo: pago.payment_method_id, tipo: pago.payment_type_id, importe: pago.transaction_amount, cuotas: pago.installments },
    }).eq("id", pedido.id).eq("estado", "esperando_pago").select("id");
    if (actualizado?.length) {
      await db.from("order_events").insert({ order_id: pedido.id, estado: "pendiente" });
      const perfil = pedido.profiles as unknown as { nombre: string; email: string };
      await enviarEmail(perfil.email, `Recibimos el pago de tu pedido #${pedido.numero}`,
        `<p>¡Hola ${esc(perfil.nombre.split(" ")[0] ?? "")}! Recibimos el pago de tu pedido <b>#${pedido.numero}</b>. Ya está en la cola de impresión y te avisamos cuando esté listo para retirar.</p>`,
        `Recibimos el pago de tu pedido #${pedido.numero}. Te avisamos cuando esté listo para retirar.`);
    }
  }
  return json({ ok: true });
});
