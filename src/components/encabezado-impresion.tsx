"use client";

import { Boton } from "./ui";
import { IconoImprimir } from "./iconos";

export function BarraImprimir({ titulo, children }: { titulo: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <h1 className="text-2xl font-bold tracking-tight">{titulo}</h1>
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        {children}
        <Boton variante="secundario" onClick={() => window.print()}><IconoImprimir className="size-4" /> Imprimir</Boton>
      </div>
    </div>
  );
}

export const CampoFecha = ({ etiqueta, valor, onChange }: { etiqueta: string; valor: string; onChange: (v: string) => void }) => (
  <label className="flex items-center gap-2 text-sm">{etiqueta}
    <input type="date" value={valor} onChange={(e) => onChange(e.target.value)} className="h-10 rounded-lg border border-slate-300 bg-white px-2" />
  </label>
);
