// Crea un pedido de impresión: valida los archivos subidos, cuenta las páginas en el servidor,
// calcula el precio con la tabla de precios y genera el link de pago de Mercado Pago.
// También sirve para volver a pagar un pedido existente ({ pagar_pedido_id }).
import { createClient } from "npm:@supabase/supabase-js@2.119.2";
import { PDFDocument } from "npm:pdf-lib@1.17.1";
import { admin, cors, crearPreferenciaMp, json, sitioDe, tokenMp } from "../_shared/comun.ts";

type ArchivoIn = { ruta: string; nombre: string; tamano: number; paginas_cliente: number; manual: boolean };
const TIPOS = ["simple_faz", "doble_faz", "doble_faz_2pag"];
const ACABADOS = ["anillado", "abrochado", "sin_acabado"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const usuario = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: { user } } = await usuario.auth.getUser();
    if (!user) return json({ error: "Tenés que iniciar sesión" }, 401);
    const db = admin();
    const body = await req.json();
    const cobrar = !!tokenMp();

    // --- Volver a pagar un pedido existente ---
    if (body.pagar_pedido_id) {
      const { data: p } = await db.from("orders").select("id,numero,total,estado,user_id").eq("id", body.pagar_pedido_id).single();
      if (!p || p.user_id !== user.id || p.estado !== "esperando_pago") return json({ error: "Ese pedido no se puede pagar" }, 400);
      if (!cobrar) return json({ error: "El pago online todavía no está habilitado" }, 400);
      return json({ numero: p.numero, pago_url: await crearPreferenciaMp(p, user.email!, sitioDe(req)) });
    }

    // --- Pedido nuevo ---
    const archivos: ArchivoIn[] = body.archivos ?? [];
    const copias = Math.trunc(Number(body.copias));
    if (!TIPOS.includes(body.tipo_impresion) || !ACABADOS.includes(body.acabado)) return json({ error: "Opciones inválidas" }, 400);
    if (!(copias >= 1 && copias <= 500)) return json({ error: "Cantidad de copias inválida" }, 400);
    if (!archivos.length || archivos.length > 10) return json({ error: "Subí entre 1 y 10 archivos" }, 400);

    const contados = [];
    for (const a of archivos) {
      if (typeof a.ruta !== "string" || !a.ruta.startsWith(`${user.id}/`) || a.ruta.includes("..")) return json({ error: "Archivo inválido" }, 400);
      const { data: blob, error } = await db.storage.from("archivos").download(a.ruta);
      if (error || !blob) return json({ error: `No encontramos el archivo "${a.nombre}". Subilo de nuevo.` }, 400);
      let paginas: number | null = null;
      try { paginas = (await PDFDocument.load(await blob.arrayBuffer(), { ignoreEncryption: true, updateMetadata: false })).getPageCount(); } catch { /* PDF ilegible */ }
      const manual = !paginas;
      if (manual) paginas = Math.trunc(Number(a.paginas_cliente)) || 0;
      if (!paginas || paginas < 1 || paginas > 5000) return json({ error: `No pudimos leer las páginas de "${a.nombre}". Indicá la cantidad a mano.` }, 400);
      contados.push({ ruta: a.ruta, nombre: String(a.nombre).slice(0, 200), tamano: blob.size, paginas, paginas_manual: manual });
    }
    const paginas = contados.reduce((s, a) => s + a.paginas, 0);
    const { data: total, error: ep } = await db.rpc("calcular_precio", {
      tipo: body.tipo_impresion, acabado: body.acabado, paginas, copias, archivos: contados.length,
    });
    if (ep) throw ep;

    const { data: pedido, error: eo } = await db.from("orders").insert({
      user_id: user.id, estado: cobrar ? "esperando_pago" : "pendiente",
      tipo_impresion: body.tipo_impresion, acabado: body.acabado, copias, paginas, total,
      observaciones: String(body.observaciones ?? "").slice(0, 500),
    }).select("id,numero,total").single();
    if (eo) throw eo;
    const { error: ef } = await db.from("order_files").insert(contados.map((a) => ({ ...a, order_id: pedido.id })));
    if (ef) throw ef;
    await db.from("order_events").insert({ order_id: pedido.id, estado: cobrar ? "esperando_pago" : "pendiente", hecho_por: user.id });

    const pago_url = cobrar ? await crearPreferenciaMp(pedido, user.email!, sitioDe(req)) : null;
    return json({ id: pedido.id, numero: pedido.numero, total: pedido.total, pago_url });
  } catch (e) {
    console.error(e);
    return json({ error: "No se pudo crear el pedido. Probá de nuevo en unos minutos." }, 500);
  }
});
