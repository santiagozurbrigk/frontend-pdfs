"use client";

import { useEffect, useRef, useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/client";
import type { Pedido } from "@/lib/tipos";
import { cx, precio } from "@/lib/util";
import { Aviso, Boton, EstadoChip, Tarjeta } from "@/components/ui";
import { IconoEscaner, IconoX } from "@/components/iconos";
import { cambiarEstado } from "@/lib/panel";

type Modo = "entregado" | "listo";
type Linea = { codigo: string; estado: "buscando" | "ok" | "no-existe" | "no-aplica"; pedido?: Pedido; motivo?: string };

function pitido(ok: boolean) {
  try {
    const ctx = new AudioContext(); const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.value = ok ? 880 : 220; o.connect(g); g.connect(ctx.destination);
    g.gain.setValueAtTime(0.15, ctx.currentTime); o.start(); o.stop(ctx.currentTime + (ok ? 0.08 : 0.35));
  } catch { /* sin audio */ }
}

// Cada código escaneado se busca EXACTO en toda la base (no en los últimos pedidos cargados).
export default function Escanear() {
  const supabase = supabaseNavegador();
  const [modo, setModo] = useState<Modo>("entregado");
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [valor, setValor] = useState("");
  const [trabajando, setTrabajando] = useState(false);
  const [msg, setMsg] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const lineasRef = useRef<Linea[]>([]);
  const enCurso = useRef<Set<string>>(new Set());
  useEffect(() => { lineasRef.current = lineas; }, [lineas]);
  useEffect(() => { input.current?.focus(); }, [modo]);

  const actualizar = (codigo: string, cambios: Partial<Linea>) =>
    setLineas((ls) => ls.map((l) => (l.codigo === codigo ? { ...l, ...cambios } : l)));

  async function procesar(crudo: string) {
    const codigo = crudo.replace(/\D/g, "").replace(/^0+/, "");
    if (!codigo) return;
    if (lineasRef.current.some((l) => l.codigo === codigo) || enCurso.current.has(codigo)) { pitido(false); setMsg({ tipo: "error", texto: `El pedido #${codigo} ya está en la lista.` }); return; }
    setMsg(null);
    enCurso.current.add(codigo); // evita duplicados si se escanea dos veces antes de redibujar
    setLineas((ls) => [{ codigo, estado: "buscando" }, ...ls]);
    const { data, error } = await supabase.rpc("pedido_por_numero", { n: Number(codigo) });
    enCurso.current.delete(codigo);
    const p = data as Pedido | null;
    if (error || !p) { pitido(false); actualizar(codigo, { estado: "no-existe", motivo: "No existe ese número de pedido" }); return; }
    const noAplica = p.estado === "cancelado" ? "Está cancelado" : p.estado === "esperando_pago" ? "Todavía no está pago" : p.estado === "vencido" && modo === "listo" ? "Está vencido" : p.estado === modo ? `Ya está ${modo === "entregado" ? "entregado" : "listo"}` : modo === "listo" && p.estado === "entregado" ? "Ya fue entregado" : null;
    pitido(!noAplica);
    actualizar(codigo, { estado: noAplica ? "no-aplica" : "ok", pedido: p, motivo: noAplica ?? undefined });
  }

  function onKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      const v = valor; setValor(""); // se limpia en el acto para que el próximo escaneo no se mezcle
      procesar(v);
    }
  }

  const validos = lineas.filter((l) => l.estado === "ok" && l.pedido);
  const importe = validos.reduce((a, l) => a + Number(l.pedido!.total), 0);

  async function aplicar() {
    setTrabajando(true); setMsg(null);
    try {
      const r = await cambiarEstado(validos.map((l) => l.pedido!.id), modo);
      setMsg({ tipo: "ok", texto: modo === "entregado" ? `${r.cambiados} pedidos marcados como entregados (${precio(importe)}).` : `${r.cambiados} pedidos marcados como listos. Se avisó por email a ${r.avisados}.` });
      setLineas([]);
    } catch (e) { setMsg({ tipo: "error", texto: (e as Error).message }); }
    setTrabajando(false);
    input.current?.focus();
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Escanear pedidos</h1>
      <div className="inline-flex rounded-xl bg-white p-1 ring-1 ring-slate-200">
        {(["entregado", "listo"] as Modo[]).map((m) => (
          <button key={m} onClick={() => { setModo(m); setLineas([]); }} className={cx(
            "rounded-lg px-4 py-2 text-sm font-semibold", modo === m ? "bg-blue-600 text-white" : "text-slate-600",
          )}>{m === "entregado" ? "Entregar al cliente" : "Marcar como listos"}</button>
        ))}
      </div>

      <Tarjeta className="p-4">
        <label className="flex items-center gap-3 rounded-xl border-2 border-dashed border-blue-300 bg-blue-50/50 px-4 py-3 focus-within:border-blue-500">
          <IconoEscaner className="size-7 text-blue-500" />
          <input ref={input} autoFocus value={valor} onChange={(e) => setValor(e.target.value)} onKeyDown={onKey}
            onBlur={() => setTimeout(() => input.current?.focus(), 150)}
            inputMode="numeric" autoComplete="off" placeholder="Escaneá la etiqueta o escribí el número y Enter"
            className="h-11 flex-1 bg-transparent text-lg font-semibold tabular-nums outline-none placeholder:font-normal placeholder:text-slate-400" />
        </label>
        <p className="mt-2 text-xs text-slate-500">El cursor queda siempre en este campo. Cada escaneo suma el pedido a la lista; al final confirmás todos juntos.</p>
      </Tarjeta>

      {msg && <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>}

      {lineas.length > 0 && (
        <Tarjeta className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3">
            <p className="text-sm"><b>{validos.length}</b> pedido{validos.length === 1 ? "" : "s"} para {modo === "entregado" ? "entregar" : "marcar listos"} · <b>{precio(importe)}</b></p>
            <div className="ml-auto flex gap-2">
              <Boton tam="sm" variante="fantasma" onClick={() => setLineas([])}>Vaciar</Boton>
              <Boton tam="sm" variante={modo === "entregado" ? "primario" : "exito"} disabled={!validos.length} cargando={trabajando} onClick={aplicar}>
                {modo === "entregado" ? `Marcar ${validos.length} como entregados` : `Marcar ${validos.length} listos y avisar`}
              </Boton>
            </div>
          </div>
          <ul className="divide-y divide-slate-100">
            {lineas.map((l) => (
              <li key={l.codigo} className={cx("flex items-center gap-3 px-4 py-3", l.estado === "no-existe" || l.estado === "no-aplica" ? "bg-rose-50/60" : "")}>
                <span className="w-16 font-bold tabular-nums">#{l.codigo}</span>
                <div className="min-w-0 flex-1 text-sm">
                  {l.estado === "buscando" && <span className="text-slate-400">Buscando…</span>}
                  {l.pedido && <p className="truncate"><b>{l.pedido.cliente?.nombre}</b> · <span className="tabular-nums">{l.pedido.cliente?.telefono}</span> · {l.pedido.archivos.length} archivo(s), {l.pedido.paginas} pág.</p>}
                  {l.motivo && <p className="font-medium text-rose-700">{l.motivo}</p>}
                </div>
                {l.pedido && <EstadoChip estado={l.pedido.estado} />}
                {l.pedido && <span className="hidden w-24 text-right font-semibold tabular-nums sm:block">{precio(l.pedido.total)}</span>}
                <button onClick={() => setLineas(lineas.filter((x) => x.codigo !== l.codigo))} aria-label="Quitar" className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100"><IconoX className="size-4" /></button>
              </li>
            ))}
          </ul>
        </Tarjeta>
      )}
    </div>
  );
}
