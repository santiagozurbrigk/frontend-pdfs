import { NextResponse } from "next/server";
import { supabaseServidor } from "@/lib/supabase/server";
import { emailListo, enviarVarios } from "@/lib/emails";
import type { Estado } from "@/lib/tipos";

const ESTADOS: Estado[] = ["pendiente", "en_proceso", "listo", "entregado", "vencido", "cancelado"];

// Cambia el estado de uno o varios pedidos (solo personal). Al pasar a "listo" avisa por email con la fecha de vencimiento.
// Con { soloAvisar: true } reenvía el aviso de listo sin cambiar el estado.
export async function POST(req: Request) {
  const { ids, estado, soloAvisar } = (await req.json()) as { ids: number[]; estado?: Estado; soloAvisar?: boolean };
  if (!Array.isArray(ids) || !ids.length || ids.length > 500 || !ids.every(Number.isInteger)) return NextResponse.json({ error: "Pedidos inválidos" }, { status: 400 });
  const supabase = await supabaseServidor();
  const { data: rol } = await supabase.rpc("mi_rol");
  if (rol !== "admin" && rol !== "empleado") return NextResponse.json({ error: "Sin permiso" }, { status: 403 });

  let cambiados: number[] = [];
  if (!soloAvisar) {
    if (!estado || !ESTADOS.includes(estado)) return NextResponse.json({ error: "Estado inválido" }, { status: 400 });
    const { data, error } = await supabase.rpc("cambiar_estado", { pedido_ids: ids, nuevo: estado });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    cambiados = ((data as { id: number }[]) ?? []).map((o) => o.id);
  }

  let avisados = 0;
  const aAvisar = soloAvisar ? ids : estado === "listo" ? cambiados : [];
  if (aAvisar.length) {
    const { data } = await supabase.from("orders").select("id,numero,vence_at,estado,profiles(nombre,email),order_files(nombre)").in("id", aAvisar);
    type Fila = { id: number; numero: number; vence_at: string | null; estado: Estado; profiles: { nombre: string; email: string } | null; order_files: { nombre: string }[] };
    const filas = ((data as unknown as Fila[]) ?? []).filter((f) => f.profiles?.email && f.vence_at && f.estado === "listo");
    ({ enviados: avisados } = await enviarVarios(filas.map((f) => emailListo({
      numero: f.numero, nombre: f.profiles!.nombre, email: f.profiles!.email, archivos: f.order_files.map((a) => a.nombre), vence_at: f.vence_at!,
    }))));
    if (avisados) await supabase.from("orders").update({ notificado_at: new Date().toISOString() }).in("id", filas.map((f) => f.id));
  }
  return NextResponse.json({ cambiados: cambiados.length, avisados });
}
