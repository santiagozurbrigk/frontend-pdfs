"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { supabaseNavegador } from "@/lib/supabase/client";
import { ACABADOS, cx, hoyAR, precio, sumarDias, TIPOS } from "@/lib/util";
import type { Acabado, TipoImpresion } from "@/lib/tipos";
import { Tarjeta } from "@/components/ui";
import { CampoFecha } from "@/components/encabezado-impresion";

type Est = {
  pedidos: number; ventas: number; ticket_promedio: number; paginas: number; clientes: number; clientes_nuevos: number; vencidos: number;
  por_dia: { dia: string; pedidos: number; ventas: number }[]; por_tipo: { tipo: TipoImpresion; pedidos: number; paginas: number }[];
  por_acabado: { acabado: Acabado; pedidos: number }[]; por_hora: { hora: number; pedidos: number }[];
  top_clientes: { nombre: string; telefono: string; pedidos: number; total: number }[]; horas_hasta_listo: number | null;
};

const hoy = hoyAR();
const PERIODOS = [
  { texto: "Hoy", d: hoy, h: hoy }, { texto: "7 días", d: sumarDias(hoy, -6), h: hoy }, { texto: "30 días", d: sumarDias(hoy, -29), h: hoy },
  { texto: "Este año", d: hoy.slice(0, 4) + "-01-01", h: hoy },
];
const numero = (n: number) => new Intl.NumberFormat("es-AR").format(n);
const COLOR = "#1d4ed8";

export default function Estadisticas() {
  const supabase = supabaseNavegador();
  const [desde, setDesde] = useState(PERIODOS[2].d);
  const [hasta, setHasta] = useState(hoy);
  const [e, setE] = useState<Est | null>(null);
  useEffect(() => { setE(null); supabase.rpc("estadisticas", { desde, hasta }).then(({ data }) => setE(data as Est)); }, [desde, hasta, supabase]);

  const kpis: [string, string][] = e ? [
    ["Ventas", precio(e.ventas)], ["Pedidos pagos", numero(e.pedidos)], ["Ticket promedio", precio(e.ticket_promedio)], ["Páginas impresas", numero(e.paginas)],
    ["Clientes que compraron", numero(e.clientes)], ["Cuentas nuevas", numero(e.clientes_nuevos)], ["Vencidos sin retirar", numero(e.vencidos)],
    ["Horas hasta estar listo", e.horas_hasta_listo != null ? String(e.horas_hasta_listo) : "s/d"],
  ] : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Estadísticas</h1>
        <div className="flex flex-wrap items-center gap-2">
          {PERIODOS.map((p) => <button key={p.texto} onClick={() => { setDesde(p.d); setHasta(p.h); }} className={cx("rounded-full px-3 py-1.5 text-sm font-medium", desde === p.d && hasta === p.h ? "bg-slate-900 text-white" : "bg-white ring-1 ring-slate-200")}>{p.texto}</button>)}
          <CampoFecha etiqueta="" valor={desde} onChange={setDesde} /><CampoFecha etiqueta="a" valor={hasta} onChange={setHasta} />
        </div>
      </div>
      {!e ? <div className="h-64 animate-pulse rounded-2xl bg-slate-200" /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {kpis.map(([t, v]) => <Tarjeta key={t} className="p-4"><p className="text-xs text-slate-500">{t}</p><p className="mt-1 text-xl font-bold tabular-nums">{v}</p></Tarjeta>)}
          </div>
          <Tarjeta className="p-4">
            <p className="mb-3 font-semibold">Ventas por día</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={e.por_dia.map((d) => ({ ...d, dia: d.dia.slice(8, 10) + "/" + d.dia.slice(5, 7) }))}>
                  <CartesianGrid stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="dia" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} width={56} />
                  <Tooltip formatter={(v, n) => (n === "ventas" ? precio(Number(v)) : v)} />
                  <Line type="monotone" dataKey="ventas" stroke={COLOR} strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Tarjeta>
          <div className="grid gap-4 lg:grid-cols-2">
            <Tarjeta className="p-4">
              <p className="mb-3 font-semibold">Mejores clientes</p>
              <ol className="space-y-1.5 text-sm">{e.top_clientes.map((c, i) => (
                <li key={c.telefono + i} className="flex justify-between gap-3"><span><span className="mr-2 text-slate-400">{i + 1}.</span>{c.nombre} <span className="text-slate-500 tabular-nums">{c.telefono}</span></span><b className="tabular-nums">{precio(c.total)}</b></li>
              ))}</ol>
            </Tarjeta>
            <Tarjeta className="p-4">
              <p className="mb-3 font-semibold">Tipo de impresión y acabado</p>
              <table className="w-full text-sm"><tbody>
                {e.por_tipo.map((t) => <tr key={t.tipo}><td className="py-1">{TIPOS[t.tipo]}</td><td className="text-right tabular-nums">{numero(t.pedidos)} pedidos</td><td className="text-right tabular-nums text-slate-500">{numero(t.paginas)} pág.</td></tr>)}
                {e.por_acabado.map((a) => <tr key={a.acabado}><td className="py-1">{ACABADOS[a.acabado]}</td><td className="text-right tabular-nums">{numero(a.pedidos)} pedidos</td><td /></tr>)}
              </tbody></table>
            </Tarjeta>
            <Tarjeta className="p-4 lg:col-span-2">
              <p className="mb-3 font-semibold">Pedidos por hora del día</p>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={e.por_hora}><CartesianGrid stroke="#e2e8f0" vertical={false} /><XAxis dataKey="hora" tick={{ fontSize: 12 }} tickFormatter={(h) => `${h}h`} /><YAxis tick={{ fontSize: 12 }} width={36} /><Tooltip labelFormatter={(h) => `${h}:00 hs`} /><Bar dataKey="pedidos" fill={COLOR} radius={[4, 4, 0, 0]} /></BarChart>
                </ResponsiveContainer>
              </div>
            </Tarjeta>
          </div>
        </>
      )}
    </div>
  );
}
