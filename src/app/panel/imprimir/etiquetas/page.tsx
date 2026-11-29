"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import JsBarcode from "jsbarcode";
import { supabaseNavegador } from "@/lib/supabase/client";
import type { Pedido } from "@/lib/tipos";
import { ACABADOS, fecha, precio, TIPOS } from "@/lib/util";

export default function Page() { return <Suspense><Etiquetas /></Suspense>; }

function Etiquetas() {
  const numeros = (useSearchParams().get("n") ?? "").split(",").map(Number).filter(Boolean);
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  useEffect(() => {
    const supabase = supabaseNavegador();
    Promise.all(numeros.map((n) => supabase.rpc("pedido_por_numero", { n }))).then((rs) => setPedidos(rs.map((r) => r.data as Pedido).filter(Boolean)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (pedidos?.length) setTimeout(() => window.print(), 400); }, [pedidos]);

  if (!pedidos) return <p className="p-6 text-slate-500">Preparando etiquetas…</p>;
  return (
    <div className="bg-white">
      <p className="p-4 text-sm text-slate-500 print:hidden">{pedidos.length} etiqueta(s). Si no se abrió el diálogo de impresión, <button className="font-semibold text-blue-600" onClick={() => window.print()}>tocá acá</button>.</p>
      {pedidos.map((p) => <Etiqueta key={p.id} p={p} />)}
    </div>
  );
}

function Etiqueta({ p }: { p: Pedido }) {
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (svg.current) JsBarcode(svg.current, String(p.numero), { format: "CODE128", width: 2, height: 70, displayValue: true, fontSize: 16, margin: 4 });
  }, [p.numero]);
  return (
    <div className="mx-auto max-w-sm break-after-page p-4 text-center text-slate-900">
      <p className="rotate-180 text-2xl font-bold">Pedido #{p.numero}</p>
      <svg ref={svg} className="mx-auto my-3" />
      <p className="text-xl font-bold tabular-nums">Tel: {p.cliente?.telefono || "-"}</p>
      <p className="text-lg font-bold">{p.cliente?.nombre}</p>
      <p className="text-sm">Fecha: {fecha(p.created_at)}</p>
      <p className="mt-2 text-sm font-semibold">{TIPOS[p.tipo_impresion]} · {ACABADOS[p.acabado]} · {p.copias} {p.copias === 1 ? "copia" : "copias"} · {p.paginas} pág.</p>
      <div className="mt-1 space-y-0.5 text-sm">{p.archivos.map((a) => <p key={a.id} className="truncate">{a.nombre}</p>)}</div>
      <p className="mt-2 text-lg font-bold">Importe: {precio(p.total)} {p.pagado_at ? "(PAGADO)" : ""}</p>
    </div>
  );
}
