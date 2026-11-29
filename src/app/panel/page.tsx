"use client";

import { useCallback, useEffect, useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/client";
import type { Estado, Pedido } from "@/lib/tipos";
import { cx, ESTADOS } from "@/lib/util";
import { Aviso, Boton, Tarjeta, Vacio } from "@/components/ui";
import { FilaPedido } from "@/components/pedido-panel";
import { IconoBuscar } from "@/components/iconos";
import { cambiarEstado, imprimirEtiquetas, reenviarAviso } from "@/lib/panel";

const POR_PAGINA = 50;
const FILTROS: (Estado | null)[] = [null, "pendiente", "en_proceso", "listo", "entregado", "vencido", "cancelado", "esperando_pago"];

export default function Pedidos() {
  const supabase = supabaseNavegador();
  const [q, setQ] = useState("");
  const [estado, setEstado] = useState<Estado | null>("pendiente");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [pagina, setPagina] = useState(0);
  const [datos, setDatos] = useState<{ total: number; pedidos: Pedido[] } | null>(null);
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [trabajando, setTrabajando] = useState(false);
  const [msg, setMsg] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  const cargar = useCallback(async () => {
    const { data, error } = await supabase.rpc("buscar_pedidos", {
      q, est: estado, desde: desde || null, hasta: hasta || null, lim: POR_PAGINA, off: pagina * POR_PAGINA,
    });
    if (error) { setMsg({ tipo: "error", texto: error.message }); return; }
    setDatos(data as { total: number; pedidos: Pedido[] });
  }, [supabase, q, estado, desde, hasta, pagina]);

  useEffect(() => { const t = setTimeout(cargar, q ? 300 : 0); return () => clearTimeout(t); }, [cargar, q]);
  useEffect(() => { setPagina(0); setSel(new Set()); }, [q, estado, desde, hasta]);

  const pedidos = datos?.pedidos ?? [];
  const todos = pedidos.length > 0 && pedidos.every((p) => sel.has(p.id));
  const elegidos = pedidos.filter((p) => sel.has(p.id));

  async function aplicar(nuevo: Estado) {
    setTrabajando(true); setMsg(null);
    try {
      const r = await cambiarEstado([...sel], nuevo);
      let texto = r.cambiados === 1 ? `1 pedido pasó a "${ESTADOS[nuevo].texto}".` : `${r.cambiados} pedidos pasaron a "${ESTADOS[nuevo].texto}".`;
      if (nuevo === "listo") texto += r.avisados === r.cambiados ? ` Se avisó por email a ${r.avisados}.` : ` Atención: se avisó por email a ${r.avisados} de ${r.cambiados}.`;
      setMsg({ tipo: "ok", texto });
      setSel(new Set());
      await cargar();
    } catch (e) { setMsg({ tipo: "error", texto: (e as Error).message }); }
    setTrabajando(false);
  }

  async function avisar() {
    setTrabajando(true);
    try { const r = await reenviarAviso([...sel]); setMsg({ tipo: "ok", texto: `Aviso reenviado a ${r.avisados} cliente(s).` }); await cargar(); }
    catch (e) { setMsg({ tipo: "error", texto: (e as Error).message }); }
    setTrabajando(false);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Pedidos</h1>
        {datos && <p className="text-sm text-slate-500">{datos.total} pedido{datos.total === 1 ? "" : "s"}</p>}
      </div>

      <Tarjeta className="space-y-3 p-3 sm:p-4">
        <div className="relative">
          <IconoBuscar className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} type="search" inputMode="search"
            placeholder="Celular, número de pedido, nombre o email"
            className="h-12 w-full rounded-xl border border-slate-300 pl-11 pr-3 text-base outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100" />
        </div>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1">
          {FILTROS.map((f) => (
            <button key={f ?? "todos"} onClick={() => setEstado(f)} className={cx(
              "shrink-0 rounded-full px-3 py-1.5 text-sm font-medium transition",
              estado === f ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200",
            )}>{f ? ESTADOS[f].texto : "Todos"}</button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label className="flex items-center gap-2">Desde <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className="h-9 rounded-lg border border-slate-300 px-2" /></label>
          <label className="flex items-center gap-2">Hasta <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className="h-9 rounded-lg border border-slate-300 px-2" /></label>
          {(desde || hasta) && <button onClick={() => { setDesde(""); setHasta(""); }} className="text-blue-600">Limpiar fechas</button>}
        </div>
      </Tarjeta>

      {msg && <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>}

      {sel.size > 0 && (
        <div className="sticky top-18 z-20 flex flex-wrap items-center gap-2 rounded-2xl bg-slate-900 p-3 text-white shadow-lg">
          <span className="px-1 text-sm font-semibold">{sel.size} seleccionado{sel.size === 1 ? "" : "s"}</span>
          <div className="ml-auto flex flex-wrap gap-2">
            <Boton tam="sm" variante="secundario" cargando={trabajando} onClick={() => aplicar("en_proceso")}>En proceso</Boton>
            <Boton tam="sm" variante="exito" cargando={trabajando} onClick={() => aplicar("listo")}>Listo + avisar</Boton>
            <Boton tam="sm" cargando={trabajando} onClick={() => aplicar("entregado")}>Entregado</Boton>
            <Boton tam="sm" variante="secundario" onClick={() => imprimirEtiquetas(elegidos.map((p) => p.numero))}>Etiquetas</Boton>
            {elegidos.every((p) => p.estado === "listo") && <Boton tam="sm" variante="secundario" cargando={trabajando} onClick={avisar}>Reenviar aviso</Boton>}
            <Boton tam="sm" variante="fantasma" className="text-white hover:bg-white/10" onClick={() => setSel(new Set())}>Quitar selección</Boton>
          </div>
        </div>
      )}

      {!datos ? (
        <div className="space-y-2">{[1, 2, 3, 4].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-200" />)}</div>
      ) : pedidos.length === 0 ? (
        <Vacio titulo="No hay pedidos" texto={q ? "Probá buscar por otro dato." : "No hay pedidos con este filtro."} />
      ) : (
        <Tarjeta className="overflow-hidden">
          <label className="flex items-center gap-3 border-b border-slate-100 bg-slate-50 px-3 py-2 text-sm text-slate-600 sm:px-4">
            <input type="checkbox" checked={todos} onChange={(e) => setSel(e.target.checked ? new Set(pedidos.map((p) => p.id)) : new Set())} className="size-5 accent-blue-600" />
            Seleccionar todos los de esta página
          </label>
          <div className="divide-y divide-slate-100">
            {pedidos.map((p) => (
              <FilaPedido key={p.id} p={p} seleccionado={sel.has(p.id)} onSeleccionar={(v) => {
                const s = new Set(sel); if (v) s.add(p.id); else s.delete(p.id); setSel(s);
              }} />
            ))}
          </div>
        </Tarjeta>
      )}

      {datos && datos.total > POR_PAGINA && (
        <div className="flex items-center justify-center gap-3 text-sm">
          <Boton tam="sm" variante="secundario" disabled={pagina === 0} onClick={() => setPagina(pagina - 1)}>Anterior</Boton>
          <span>Página {pagina + 1} de {Math.ceil(datos.total / POR_PAGINA)}</span>
          <Boton tam="sm" variante="secundario" disabled={(pagina + 1) * POR_PAGINA >= datos.total} onClick={() => setPagina(pagina + 1)}>Siguiente</Boton>
        </div>
      )}
    </div>
  );
}
