// Tarea diaria (la llama pg_cron):
//  1. Pedidos "listo" con 30 días cumplidos -> "vencido".
//  2. Pedidos "esperando pago" de más de 24 hs -> "cancelado".
//  3. Borra los archivos 7 días después de entregado, vencido o cancelado (decisión del dueño).
import { admin, json } from "../_shared/comun.ts";

Deno.serve(async (req) => {
  const db = admin();
  // La clave está guardada en Vault (la tarea programada la lee de ahí); nadie la copia a mano.
  const { data: ok } = await db.rpc("cron_secreto_ok", { s: req.headers.get("x-cron-secret") ?? "" });
  if (ok !== true) return json({ error: "no autorizado" }, 401);
  const ahora = new Date();
  const hace = (dias: number) => new Date(ahora.getTime() - dias * 864e5).toISOString();

  const { data: vencidos } = await db.from("orders").update({ estado: "vencido" }).eq("estado", "listo").lte("vence_at", ahora.toISOString()).select("id");
  if (vencidos?.length) await db.from("order_events").insert(vencidos.map((o) => ({ order_id: o.id, estado: "vencido" })));

  const { data: impagos } = await db.from("orders").update({ estado: "cancelado", cancelado_at: ahora.toISOString() })
    .eq("estado", "esperando_pago").lte("created_at", hace(1)).select("id");
  if (impagos?.length) await db.from("order_events").insert(impagos.map((o) => ({ order_id: o.id, estado: "cancelado" })));

  // Archivos a borrar (en tandas para no pasarse del tiempo de la función)
  const { data: aBorrar } = await db.from("orders").select("id, order_files(ruta)").is("archivos_borrados_at", null)
    .or(`and(estado.eq.entregado,entregado_at.lte.${hace(7)}),and(estado.eq.vencido,vence_at.lte.${hace(7)}),and(estado.eq.cancelado,cancelado_at.lte.${hace(7)})`)
    .limit(300);
  let archivos = 0;
  for (const o of aBorrar ?? []) {
    const rutas = (o.order_files as { ruta: string | null }[]).map((f) => f.ruta).filter((r): r is string => !!r);
    if (rutas.length) {
      const { error } = await db.storage.from("archivos").remove(rutas);
      if (error) { console.error("borrar", o.id, error); continue; }
      archivos += rutas.length;
    }
    await db.from("orders").update({ archivos_borrados_at: ahora.toISOString() }).eq("id", o.id);
  }
  return json({ vencidos: vencidos?.length ?? 0, cancelados: impagos?.length ?? 0, pedidos_limpiados: aBorrar?.length ?? 0, archivos });
});
