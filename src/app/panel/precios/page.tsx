"use client";

import { useEffect, useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/client";
import { Aviso, Boton, Tarjeta } from "@/components/ui";
import { calcularPrecio, fechaHora, precio } from "@/lib/util";

type Fila = { clave: string; etiqueta: string; valor: number; updated_at: string };

export default function Precios() {
  const supabase = supabaseNavegador();
  const [filas, setFilas] = useState<Fila[]>([]);
  const [valores, setValores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);
  const [msg, setMsg] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  const cargar = async () => {
    const { data } = await supabase.from("precios").select("*").order("clave");
    setFilas((data as Fila[]) ?? []);
    setValores(Object.fromEntries(((data as Fila[]) ?? []).map((f) => [f.clave, String(Number(f.valor))])));
  };
  useEffect(() => { cargar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const cambiados = filas.filter((f) => Number(valores[f.clave]) !== Number(f.valor));

  async function guardar() {
    setGuardando(true); setMsg(null);
    for (const f of cambiados) {
      const { error } = await supabase.from("precios").update({ valor: Number(valores[f.clave]), updated_at: new Date().toISOString() }).eq("clave", f.clave);
      if (error) { setMsg({ tipo: "error", texto: error.message }); setGuardando(false); return; }
    }
    setMsg({ tipo: "ok", texto: "Precios actualizados. Se aplican a los pedidos nuevos." });
    setGuardando(false);
    cargar();
  }

  const p = Object.fromEntries(Object.entries(valores).map(([k, v]) => [k, Number(v) || 0]));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Precios</h1>
      {msg && <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>}
      <Tarjeta className="divide-y divide-slate-100">
        {filas.map((f) => (
          <label key={f.clave} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <span><span className="block text-sm font-semibold">{f.etiqueta}</span><span className="text-xs text-slate-500">Actualizado {fechaHora(f.updated_at)}</span></span>
            <span className="flex items-center gap-1">$<input type="number" min={0} step={1} value={valores[f.clave] ?? ""} onChange={(e) => setValores({ ...valores, [f.clave]: e.target.value })}
              className="h-10 w-28 rounded-xl border border-slate-300 px-3 text-right font-semibold" /></span>
          </label>
        ))}
      </Tarjeta>
      <p className="text-sm text-slate-600">Ejemplo con estos precios: 100 páginas doble faz anilladas, 1 copia = <b>{precio(calcularPrecio(p, "doble_faz", "anillado", 100, 1, 1))}</b></p>
      <Boton disabled={!cambiados.length} cargando={guardando} onClick={guardar}>Guardar {cambiados.length ? `(${cambiados.length})` : ""}</Boton>
    </div>
  );
}
