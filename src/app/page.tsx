"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/client";
import { useSesion } from "@/components/providers";
import { EstadoChip, Tarjeta } from "@/components/ui";
import type { Pedido, Precios } from "@/lib/tipos";
import { fecha, precio } from "@/lib/util";

export default function Inicio() {
  const { user, perfil, cargando } = useSesion();
  const [precios, setPrecios] = useState<Precios | null>(null);
  const [ultimos, setUltimos] = useState<Pedido[] | null>(null);

  useEffect(() => {
    const supabase = supabaseNavegador();
    supabase.from("precios").select("clave,valor").then(({ data }) =>
      setPrecios(Object.fromEntries((data ?? []).map((p: { clave: string; valor: number }) => [p.clave, Number(p.valor)]))));
    if (user) supabase.from("orders").select("*, archivos:order_files(*)").eq("user_id", user.id)
      .not("estado", "in", "(cancelado)").order("created_at", { ascending: false }).limit(3)
      .then(({ data }) => setUltimos((data as Pedido[]) ?? []));
  }, [user]);

  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-blue-800 to-blue-600 px-6 py-10 text-white sm:px-10">
        <p className="inline-block rounded-full bg-yellow-300 px-3 py-1 text-xs font-bold uppercase tracking-wide text-blue-900">Impresiones Low Cost</p>
        <h1 className="mt-4 max-w-xl text-3xl font-bold tracking-tight sm:text-4xl">
          {perfil ? `¡Hola ${perfil.nombre.split(" ")[0]}! ¿Qué imprimimos hoy?` : "Subí tus PDFs, pagá online y retiralos impresos."}
        </h1>
        <p className="mt-2 max-w-xl text-blue-100">Elegís simple o doble faz, anillado o abrochado y la cantidad de copias. Te avisamos por email cuando esté listo.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          {user ? (
            <Link href="/nuevo-pedido" className="inline-flex h-12 items-center rounded-xl bg-yellow-300 px-6 font-bold text-blue-900 shadow-lg hover:bg-yellow-200">Hacer un pedido</Link>
          ) : !cargando && (
            <>
              <Link href="/registro" className="inline-flex h-12 items-center rounded-xl bg-yellow-300 px-6 font-bold text-blue-900 shadow-lg hover:bg-yellow-200">Crear cuenta</Link>
              <Link href="/ingresar" className="inline-flex h-12 items-center rounded-xl bg-white/15 px-6 font-semibold text-white ring-1 ring-white/40 hover:bg-white/25">Ya tengo cuenta</Link>
            </>
          )}
        </div>
      </section>

      {ultimos && ultimos.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-end justify-between"><h2 className="text-lg font-bold">Tus últimos pedidos</h2><Link href="/mis-pedidos" className="text-sm font-semibold text-blue-700">Ver todos</Link></div>
          <div className="grid gap-3 sm:grid-cols-3">
            {ultimos.map((p) => (
              <Link key={p.id} href="/mis-pedidos" className="block min-w-0"><Tarjeta className="p-4 transition hover:ring-blue-300">
                <div className="flex items-center justify-between gap-2"><span className="font-bold">#{p.numero}</span><EstadoChip estado={p.estado} /></div>
                <p className="mt-1 truncate text-sm text-slate-600">{p.archivos.map((a) => a.nombre).join(", ")}</p>
                <p className="mt-1 text-xs text-slate-500">{fecha(p.created_at)} · {precio(p.total)}</p>
              </Tarjeta></Link>
            ))}
          </div>
        </section>
      )}

      <section className="grid gap-4 sm:grid-cols-3">
        {[["1", "Subí tus PDFs", "Contamos las páginas automáticamente y ves el precio al instante."],
          ["2", "Pagá online", "Con Mercado Pago: débito, crédito o dinero en cuenta."],
          ["3", "Retirá en el local", "Te avisamos por email cuando esté listo. Tenés 30 días para retirarlo."]].map(([n, t, d]) => (
          <Tarjeta key={n} className="p-5">
            <span className="grid size-9 place-items-center rounded-full bg-blue-700 font-bold text-white">{n}</span>
            <p className="mt-3 font-semibold">{t}</p><p className="mt-1 text-sm text-slate-600">{d}</p>
          </Tarjeta>
        ))}
      </section>

      {precios && (
        <Tarjeta className="p-5">
          <h2 className="text-lg font-bold">Precios</h2>
          <dl className="mt-3 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
            {[["Simple faz, por página", precios.simple_faz], ["Doble faz, por página", precios.doble_faz], ["Anillado, por archivo y copia", precios.anillado]].map(([t, v]) => (
              <div key={t as string} className="flex justify-between border-b border-slate-100 py-1.5"><dt className="text-slate-600">{t}</dt><dd className="font-semibold">{precio(Number(v))}</dd></div>
            ))}
          </dl>
        </Tarjeta>
      )}
    </div>
  );
}
