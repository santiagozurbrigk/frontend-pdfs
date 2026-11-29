"use client";

import { useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/client";
import type { Archivo, Pedido } from "@/lib/tipos";
import { ACABADOS, cx, fecha, fechaHora, linkWhatsappListo, precio, tamano, TIPOS } from "@/lib/util";
import { EstadoChip } from "./ui";
import { IconoImprimir, IconoWhatsapp } from "./iconos";
import { imprimirEtiquetas } from "@/lib/panel";

// Abre el archivo: los nuevos están en Supabase (link temporal), los del sistema viejo en S3.
export async function abrirArchivo(a: Archivo) {
  if (a.url) { window.open(a.url, "_blank"); return; }
  if (!a.ruta) return;
  const { data } = await supabaseNavegador().storage.from("archivos").createSignedUrl(a.ruta, 600, { download: a.nombre });
  if (data?.signedUrl) window.open(data.signedUrl, "_blank");
}

export function FilaPedido({ p, seleccionado, onSeleccionar }: { p: Pedido; seleccionado?: boolean; onSeleccionar?: (v: boolean) => void }) {
  const [abierto, setAbierto] = useState(false);
  const wa = p.cliente ? linkWhatsappListo(p.cliente.telefono, p.cliente.nombre, p.numero, p.vence_at) : null;
  const manual = p.archivos.some((a) => a.paginas_manual);

  return (
    <div className={cx("px-3 py-3 sm:px-4", seleccionado && "bg-blue-50/60")}>
      <div className="flex items-start gap-3">
        {onSeleccionar && (
          <input type="checkbox" checked={!!seleccionado} onChange={(e) => onSeleccionar(e.target.checked)}
            aria-label={`Seleccionar pedido ${p.numero}`} className="mt-1 size-5 shrink-0 accent-blue-700" />
        )}
        <button onClick={() => setAbierto(!abierto)} className="min-w-0 flex-1 text-left">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-base font-bold tabular-nums">#{p.numero}</span>
            <EstadoChip estado={p.estado} />
            <span className="text-xs text-slate-500">{fechaHora(p.created_at)}</span>
            {manual && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">revisar páginas</span>}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 text-sm">
            <span className="font-semibold tabular-nums text-slate-900">{p.cliente?.telefono || "sin celular"}</span>
            <span className="font-medium text-slate-700">{p.cliente?.nombre || "Sin nombre"}</span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {p.archivos.length} archivo{p.archivos.length === 1 ? "" : "s"} · {p.paginas} pág. · {TIPOS[p.tipo_impresion]} · {ACABADOS[p.acabado]} · {p.copias} {p.copias === 1 ? "copia" : "copias"} · {precio(p.total)}
            {p.estado === "listo" && p.vence_at && ` · vence ${fecha(p.vence_at)}`}
          </p>
        </button>
        <div className="flex shrink-0 items-center gap-1">
          {wa && p.estado === "listo" && <a href={wa} target="_blank" rel="noreferrer" title="Avisar por WhatsApp" aria-label="Avisar por WhatsApp" className="grid size-9 place-items-center rounded-lg text-emerald-600 hover:bg-emerald-50"><IconoWhatsapp /></a>}
          <button onClick={() => imprimirEtiquetas([p.numero])} title="Imprimir etiqueta" aria-label="Imprimir etiqueta" className="grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><IconoImprimir /></button>
        </div>
      </div>
      {abierto && (
        <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm sm:ml-8">
          {p.archivos_borrados_at ? <p className="text-slate-500">Los archivos se borraron el {fecha(p.archivos_borrados_at)}.</p> : (
            <ul className="space-y-1.5">
              {p.archivos.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate">{a.nombre} <span className="text-slate-500">{a.paginas != null && `· ${a.paginas} pág.`} {a.paginas_manual && "(cargadas a mano)"} {tamano(a.tamano)}</span></span>
                  <button onClick={() => abrirArchivo(a)} className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-blue-800 ring-1 ring-blue-200 hover:bg-blue-50">Descargar</button>
                </li>
              ))}
            </ul>
          )}
          {p.observaciones && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-amber-900">Aclaración: {p.observaciones}</p>}
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-200 pt-2 text-xs text-slate-500">
            <span>Email: {p.cliente?.email}</span>
            {p.pagado_at && <span>Pagado: {fechaHora(p.pagado_at)}</span>}
            {p.listo_at && <span>Listo: {fechaHora(p.listo_at)}</span>}
            {p.entregado_at && <span>Entregado: {fechaHora(p.entregado_at)}{p.entregado_por_nombre ? ` por ${p.entregado_por_nombre}` : ""}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
