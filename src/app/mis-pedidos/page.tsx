"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/client";
import { useSesion } from "@/components/providers";
import { Aviso, Boton, EstadoChip, Tarjeta, Vacio } from "@/components/ui";
import type { Pedido } from "@/lib/tipos";
import { ACABADOS, fecha, fechaHora, precio, TIPOS } from "@/lib/util";

export default function Page() { return <Suspense><MisPedidos /></Suspense>; }

function MisPedidos() {
  const { user } = useSesion();
  const nuevo = useSearchParams().get("nuevo");
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [trabajando, setTrabajando] = useState<number | null>(null);
  const [confirmar, setConfirmar] = useState<number | null>(null);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    if (!user) return;
    const { data } = await supabaseNavegador().from("orders").select("*, archivos:order_files(*)")
      .eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
    setPedidos((data as Pedido[]) ?? []);
  }, [user]);
  useEffect(() => { cargar(); }, [cargar]);

  async function pagar(id: number) {
    setTrabajando(id); setError("");
    const { data, error } = await supabaseNavegador().functions.invoke("crear-pedido", { body: { pagar_pedido_id: id } });
    if (error || !data?.pago_url) { setError("No se pudo generar el link de pago. Probá de nuevo en unos minutos."); setTrabajando(null); return; }
    window.location.assign(data.pago_url);
  }

  async function cancelar(id: number) {
    setTrabajando(id); setError("");
    const { error } = await supabaseNavegador().rpc("cancelar_pedido", { pedido_id: id });
    setTrabajando(null); setConfirmar(null);
    if (error) setError("Ese pedido ya está pago y no se puede cancelar desde acá. Consultanos en el local.");
    cargar();
  }

  if (!pedidos) return <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-200" />)}</div>;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-end justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Mis pedidos</h1>
        <Link href="/nuevo-pedido" className="inline-flex h-10 items-center rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white">Nuevo pedido</Link>
      </div>
      {nuevo && <Aviso tipo="ok">¡Recibimos tu pedido #{nuevo}! Te avisamos por email cuando esté listo para retirar.</Aviso>}
      {error && <Aviso>{error}</Aviso>}
      {pedidos.length === 0 ? <Vacio titulo="Todavía no hiciste pedidos" /> : pedidos.map((p) => (
        <Tarjeta key={p.id} className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><p className="text-lg font-bold">Pedido #{p.numero}</p><p className="text-xs text-slate-500">{fechaHora(p.created_at)}</p></div>
            <EstadoChip estado={p.estado} />
          </div>
          <ul className="mt-3 space-y-1 text-sm text-slate-700">
            {p.archivos.map((a) => <li key={a.id} className="flex justify-between gap-3"><span className="truncate">{a.nombre}</span>{a.paginas != null && <span className="shrink-0 text-slate-500">{a.paginas} pág.</span>}</li>)}
          </ul>
          <p className="mt-2 text-xs text-slate-500">{TIPOS[p.tipo_impresion]} · {ACABADOS[p.acabado]} · {p.copias} {p.copias === 1 ? "copia" : "copias"} · {p.paginas} {p.paginas === 1 ? "página" : "páginas"}</p>
          {p.estado === "listo" && p.vence_at && <Aviso tipo="ok">¡Ya podés retirarlo! Tenés tiempo hasta el <b>{fecha(p.vence_at)}</b>.</Aviso>}
          {p.estado === "vencido" && <p className="mt-2 text-sm text-slate-600">Pasaron los 30 días para retirarlo.</p>}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <span className="font-bold">{precio(p.total)}</span>
            {p.estado === "esperando_pago" && (confirmar === p.id ? (
              <div className="flex items-center gap-2">
                <span className="text-sm text-slate-600">¿Cancelar el pedido?</span>
                <Boton tam="sm" variante="secundario" onClick={() => setConfirmar(null)}>No</Boton>
                <Boton tam="sm" variante="peligro" cargando={trabajando === p.id} onClick={() => cancelar(p.id)}>Sí, cancelar</Boton>
              </div>
            ) : (
              <div className="flex gap-2">
                <Boton tam="sm" variante="peligro" onClick={() => setConfirmar(p.id)}>Cancelar</Boton>
                <Boton tam="sm" cargando={trabajando === p.id} onClick={() => pagar(p.id)}>Pagar ahora</Boton>
              </div>
            ))}
          </div>
        </Tarjeta>
      ))}
    </div>
  );
}
