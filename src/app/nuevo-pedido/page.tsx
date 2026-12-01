"use client";

import { useEffect, useRef, useState } from "react";
import { PDFDocument } from "pdf-lib";
import { supabaseNavegador } from "@/lib/supabase/client";
import { useSesion } from "@/components/providers";
import { Aviso, Boton, Tarjeta } from "@/components/ui";
import { IconoMas, IconoMenos, IconoX } from "@/components/iconos";
import type { Acabado, Precios, TipoImpresion } from "@/lib/tipos";
import { ACABADOS, calcularPrecio, cx, precio, tamano, TIPOS } from "@/lib/util";

type ArchivoLocal = { id: string; file: File; paginas: number | null; leyendo: boolean; manual: string };
const MAX_ARCHIVOS = 10;
const MAX_MB = 100;

async function contarPaginas(file: File): Promise<number | null> {
  try {
    const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true, updateMetadata: false });
    return doc.getPageCount() || null;
  } catch {
    return null;
  }
}

const nombreSeguro = (n: string) => n.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.\-]+/g, "_").slice(-120);

export default function NuevoPedido() {
  const { user } = useSesion();
  const [precios, setPrecios] = useState<Precios>({});
  const [archivos, setArchivos] = useState<ArchivoLocal[]>([]);
  const [tipo, setTipo] = useState<TipoImpresion>("doble_faz");
  const [acabado, setAcabado] = useState<Acabado>("anillado");
  const [copias, setCopias] = useState(1);
  const [observaciones, setObservaciones] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState<string | null>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    supabaseNavegador().from("precios").select("clave,valor").then(({ data }) =>
      setPrecios(Object.fromEntries((data ?? []).map((p: { clave: string; valor: number }) => [p.clave, Number(p.valor)]))));
  }, []);

  function agregar(lista: FileList | null) {
    if (!lista) return;
    setError("");
    const nuevos: ArchivoLocal[] = [];
    for (const file of Array.from(lista)) {
      if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") { setError(`"${file.name}" no es un PDF. Si es un Word, guardalo como PDF y subilo de nuevo.`); continue; }
      if (file.size > MAX_MB * 1048576) { setError(`"${file.name}" pesa más de ${MAX_MB} MB.`); continue; }
      nuevos.push({ id: crypto.randomUUID(), file, paginas: null, leyendo: true, manual: "" });
    }
    const total = [...archivos, ...nuevos].slice(0, MAX_ARCHIVOS);
    if (archivos.length + nuevos.length > MAX_ARCHIVOS) setError(`Podés subir hasta ${MAX_ARCHIVOS} archivos por pedido.`);
    setArchivos(total);
    nuevos.forEach(async (a) => {
      const paginas = await contarPaginas(a.file);
      setArchivos((ls) => ls.map((x) => (x.id === a.id ? { ...x, paginas, leyendo: false } : x)));
    });
  }

  const paginasDe = (a: ArchivoLocal) => a.paginas ?? (Number(a.manual) || 0);
  const paginas = archivos.reduce((s, a) => s + paginasDe(a), 0);
  const faltanPaginas = archivos.some((a) => !a.leyendo && !paginasDe(a));
  const leyendo = archivos.some((a) => a.leyendo);
  const total = calcularPrecio(precios, tipo, acabado, paginas, copias, archivos.length);

  async function confirmar() {
    if (!user || !archivos.length) return;
    setError("");
    const supabase = supabaseNavegador();
    const carpeta = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const subidos = [];
    for (const [i, a] of archivos.entries()) {
      setEnviando(`Subiendo archivo ${i + 1} de ${archivos.length}…`);
      const ruta = `${carpeta}/${i + 1}-${nombreSeguro(a.file.name)}`;
      const { error } = await supabase.storage.from("archivos").upload(ruta, a.file, { contentType: "application/pdf" });
      if (error) { setError(`No se pudo subir "${a.file.name}". Revisá tu conexión y probá de nuevo.`); setEnviando(null); return; }
      subidos.push({ ruta, nombre: a.file.name, tamano: a.file.size, paginas_cliente: paginasDe(a), manual: a.paginas == null });
    }
    setEnviando("Calculando el precio final…");
    const { data, error } = await supabase.functions.invoke("crear-pedido", {
      body: { archivos: subidos, tipo_impresion: tipo, acabado, copias, observaciones: observaciones.trim() },
    });
    if (error || !data?.numero) {
      let detalle = "";
      try { detalle = (await (error as { context?: Response })?.context?.json())?.error ?? ""; } catch { /* sin detalle */ }
      setError(detalle || "No se pudo crear el pedido. Probá de nuevo en unos minutos.");
      setEnviando(null);
      return;
    }
    if (data.pago_url) { setEnviando("Te llevamos a Mercado Pago…"); window.location.assign(data.pago_url); return; }
    window.location.href = `/mis-pedidos?nuevo=${data.numero}`;
  }

  const Opcion = ({ activo, onClick, titulo, detalle }: { activo: boolean; onClick: () => void; titulo: string; detalle?: string }) => (
    <button type="button" onClick={onClick} className={cx(
      "rounded-xl px-4 py-3 text-left ring-1 transition",
      activo ? "bg-blue-50 ring-2 ring-blue-600" : "bg-white ring-slate-300 hover:bg-slate-50",
    )}>
      <span className="block text-sm font-semibold">{titulo}</span>
      {detalle && <span className="block text-xs text-slate-500">{detalle}</span>}
    </button>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-5">
        <h1 className="text-2xl font-bold tracking-tight">Nuevo pedido</h1>

        <Tarjeta className="p-4 sm:p-5">
          <p className="mb-3 font-semibold">1. Tus archivos</p>
          <div
            onDragOver={(e) => { e.preventDefault(); setArrastrando(true); }}
            onDragLeave={() => setArrastrando(false)}
            onDrop={(e) => { e.preventDefault(); setArrastrando(false); agregar(e.dataTransfer.files); }}
            onClick={() => input.current?.click()}
            className={cx("cursor-pointer rounded-2xl border-2 border-dashed px-4 py-8 text-center transition",
              arrastrando ? "border-blue-600 bg-blue-50" : "border-slate-300 hover:border-blue-400 hover:bg-slate-50")}
          >
            <p className="font-semibold text-blue-800">Tocá para elegir tus PDFs</p>
            <p className="mt-1 text-sm text-slate-500">o arrastralos acá · hasta {MAX_ARCHIVOS} archivos de {MAX_MB} MB</p>
            <input ref={input} type="file" accept="application/pdf,.pdf" multiple hidden onChange={(e) => { agregar(e.target.files); e.target.value = ""; }} />
          </div>
          {archivos.length > 0 && (
            <ul className="mt-3 divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200">
              {archivos.map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-3 py-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-rose-50 text-[10px] font-bold text-rose-600">PDF</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{a.file.name}</p>
                    <p className="text-xs text-slate-500">{tamano(a.file.size)} · {a.leyendo ? "contando páginas…" : a.paginas ? `${a.paginas} ${a.paginas === 1 ? "página" : "páginas"}` : "no pudimos leer las páginas"}</p>
                    {!a.leyendo && a.paginas == null && (
                      <label className="mt-1 flex items-center gap-2 text-xs text-slate-700">Cantidad de páginas:
                        <input type="number" min={1} value={a.manual} onChange={(e) => setArchivos(archivos.map((x) => (x.id === a.id ? { ...x, manual: e.target.value } : x)))}
                          className="h-8 w-20 rounded-lg border border-amber-400 px-2" />
                      </label>
                    )}
                  </div>
                  <button onClick={() => setArchivos(archivos.filter((x) => x.id !== a.id))} aria-label={`Quitar ${a.file.name}`} className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100"><IconoX className="size-4" /></button>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>

        <Tarjeta className="space-y-4 p-4 sm:p-5">
          <p className="font-semibold">2. ¿Cómo lo imprimimos?</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {(Object.keys(TIPOS) as TipoImpresion[]).map((t) => (
              <Opcion key={t} activo={tipo === t} onClick={() => setTipo(t)} titulo={TIPOS[t]} detalle={precios[t] != null ? `${precio(precios[t])} por página` : undefined} />
            ))}
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {(Object.keys(ACABADOS) as Acabado[]).map((t) => (
              <Opcion key={t} activo={acabado === t} onClick={() => setAcabado(t)} titulo={ACABADOS[t]} detalle={precios[t] ? `${precio(precios[t])} por archivo` : "Sin costo"} />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-sm font-medium text-slate-700">Copias de cada archivo</span>
            <div className="flex items-center rounded-xl ring-1 ring-slate-300">
              <button onClick={() => setCopias(Math.max(1, copias - 1))} aria-label="Una copia menos" className="grid size-10 place-items-center"><IconoMenos className="size-4" /></button>
              <input value={copias} onChange={(e) => setCopias(Math.min(500, Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1)))} inputMode="numeric" aria-label="Copias" className="w-12 text-center font-semibold outline-none" />
              <button onClick={() => setCopias(Math.min(500, copias + 1))} aria-label="Una copia más" className="grid size-10 place-items-center"><IconoMas className="size-4" /></button>
            </div>
          </div>
          <label className="block"><span className="mb-1.5 block text-sm font-medium text-slate-700">Aclaraciones (opcional)</span>
            <textarea rows={2} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} maxLength={500}
              placeholder="Ej: imprimir solo de la página 3 a la 20, tapa en color…" className="w-full rounded-xl border border-slate-300 p-3 text-[15px] outline-none focus:border-blue-500" />
          </label>
        </Tarjeta>
      </div>

      <div className="lg:pt-12">
        <Tarjeta className="sticky top-20 space-y-3 p-5">
          <p className="font-semibold">Resumen</p>
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between"><dt className="text-slate-500">Archivos</dt><dd>{archivos.length}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Páginas</dt><dd>{paginas}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Impresión</dt><dd>{TIPOS[tipo]}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Acabado</dt><dd>{ACABADOS[acabado]}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Copias</dt><dd>{copias}</dd></div>
          </dl>
          <div className="flex items-baseline justify-between border-t border-slate-100 pt-3"><span className="font-semibold">Total</span><span className="text-2xl font-bold">{precio(total)}</span></div>
          {error && <Aviso>{error}</Aviso>}
          {faltanPaginas && <Aviso tipo="info">Completá la cantidad de páginas de los archivos que no pudimos leer.</Aviso>}
          <Boton tam="lg" className="w-full" disabled={!archivos.length || leyendo || faltanPaginas} cargando={!!enviando} onClick={confirmar}>
            {enviando ?? "Confirmar y pagar"}
          </Boton>
          <p className="text-xs text-slate-500">Vas a pagar con Mercado Pago. El pedido entra a la cola de impresión cuando se acredita el pago.</p>
        </Tarjeta>
      </div>
    </div>
  );
}
