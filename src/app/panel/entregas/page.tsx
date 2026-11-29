"use client";

import { useEffect, useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/client";
import type { Pedido } from "@/lib/tipos";
import { fecha, hoyAR, precio } from "@/lib/util";
import { Tarjeta, Vacio } from "@/components/ui";
import { BarraImprimir, CampoFecha } from "@/components/encabezado-impresion";

type Reporte = { cantidad: number; importe: number; pedidos: Pedido[] };

export default function Entregas() {
  const supabase = supabaseNavegador();
  const [dia, setDia] = useState(hoyAR());
  const [r, setR] = useState<Reporte | null>(null);
  useEffect(() => { setR(null); supabase.rpc("reporte_entregas", { dia }).then(({ data }) => setR(data as Reporte)); }, [dia, supabase]);
  const paginas = r?.pedidos.reduce((a, p) => a + p.paginas * p.copias, 0) ?? 0;
  const hora = (s: string | null) => s ? new Date(s).toLocaleTimeString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", hour: "2-digit", minute: "2-digit" }) : "";

  return (
    <div className="space-y-4">
      <BarraImprimir titulo={`Entregas del ${fecha(dia + "T12:00:00")}`}><CampoFecha etiqueta="Día" valor={dia} onChange={setDia} /></BarraImprimir>
      <div className="grid grid-cols-3 gap-3">
        {[["Pedidos entregados", r?.cantidad ?? "…"], ["Páginas impresas", r ? paginas : "…"], ["Importe total", r ? precio(r.importe) : "…"]].map(([t, v]) => (
          <Tarjeta key={t as string} className="p-4 print:shadow-none"><p className="text-xs text-slate-500">{t}</p><p className="mt-1 text-xl font-bold tabular-nums sm:text-2xl">{v}</p></Tarjeta>
        ))}
      </div>
      {r && r.pedidos.length === 0 ? <Vacio titulo="No hubo entregas ese día" /> : r && (
        <Tarjeta className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-3 py-2">Hora</th><th className="px-3 py-2">Pedido</th><th className="px-3 py-2">Cliente</th><th className="px-3 py-2">Trabajo</th><th className="px-3 py-2 text-right">Importe</th><th className="px-3 py-2">Entregó</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {r.pedidos.map((p) => (
                <tr key={p.id} className="align-top">
                  <td className="px-3 py-2 tabular-nums">{hora(p.entregado_at)}</td>
                  <td className="px-3 py-2 font-bold tabular-nums">#{p.numero}</td>
                  <td className="px-3 py-2"><p className="font-semibold tabular-nums">{p.cliente?.telefono}</p><p className="text-slate-500">{p.cliente?.nombre}</p></td>
                  <td className="px-3 py-2">{p.archivos.map((a) => <p key={a.id} className="max-w-xs truncate">{a.nombre}</p>)}<p className="text-xs text-slate-500">{p.paginas} pág. · {p.copias} cop.</p></td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">{precio(p.total)}</td>
                  <td className="px-3 py-2 text-slate-500">{p.entregado_por_nombre}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr className="border-t-2 border-slate-200 font-bold"><td className="px-3 py-2" colSpan={4}>Total</td><td className="px-3 py-2 text-right tabular-nums">{precio(r.importe)}</td><td /></tr></tfoot>
          </table>
        </Tarjeta>
      )}
    </div>
  );
}
