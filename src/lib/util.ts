import type { Acabado, Estado, Precios, TipoImpresion } from "./tipos";

export const precio = (n: number) =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(Number(n));

const TZ = "America/Argentina/Buenos_Aires";
export const fecha = (s: string | null | undefined) =>
  s ? new Date(s).toLocaleDateString("es-AR", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" }) : "-";
export const fechaHora = (s: string | null | undefined) =>
  s ? new Date(s).toLocaleString("es-AR", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "-";
export const hora = (s: string | null | undefined) =>
  s ? new Date(s).toLocaleTimeString("es-AR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }) : "";
export const hoyAR = () => new Date().toLocaleDateString("en-CA", { timeZone: TZ });
export const sumarDias = (iso: string, dias: number) => {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
};

export const ESTADOS: Record<Estado, { texto: string; clase: string }> = {
  esperando_pago: { texto: "Esperando pago", clase: "bg-orange-100 text-orange-800 ring-orange-200" },
  pendiente: { texto: "Pendiente", clase: "bg-amber-100 text-amber-800 ring-amber-200" },
  en_proceso: { texto: "En proceso", clase: "bg-sky-100 text-sky-800 ring-sky-200" },
  listo: { texto: "Listo para retirar", clase: "bg-emerald-100 text-emerald-800 ring-emerald-200" },
  entregado: { texto: "Entregado", clase: "bg-slate-100 text-slate-700 ring-slate-200" },
  vencido: { texto: "Vencido", clase: "bg-zinc-200 text-zinc-700 ring-zinc-300" },
  cancelado: { texto: "Cancelado", clase: "bg-rose-100 text-rose-700 ring-rose-200" },
};

export const TIPOS: Record<TipoImpresion, string> = { simple_faz: "Simple faz", doble_faz: "Doble faz", doble_faz_2pag: "Doble faz, 2 páginas por carilla" };
export const ACABADOS: Record<Acabado, string> = { anillado: "Anillado", abrochado: "Abrochado", sin_acabado: "Sin acabado" };

// Misma fórmula que public.calcular_precio en la base.
export const calcularPrecio = (p: Precios, tipo: TipoImpresion, acabado: Acabado, paginas: number, copias: number, archivos: number) =>
  (p[tipo] ?? 0) * paginas * copias + (p[acabado] ?? 0) * archivos * copias;

export function telefonoWhatsapp(tel: string) {
  let d = (tel || "").replace(/\D/g, "");
  if (!d) return null;
  if (d.startsWith("54")) d = d.slice(2);
  if (d.startsWith("9")) d = d.slice(1);
  if (d.startsWith("0")) d = d.slice(1);
  d = d.replace(/^(\d{2,4})15(\d{6,8})$/, "$1$2");
  if (d.length !== 10) return null;
  return "549" + d;
}

export function linkWhatsappListo(tel: string, nombre: string, numero: number, vence: string | null) {
  const n = telefonoWhatsapp(tel);
  if (!n) return null;
  const texto = `Hola ${nombre.split(" ")[0] || ""}! Tu pedido #${numero} de Impresiones Low Cost ya está listo para retirar.${vence ? ` Tenés tiempo de retirarlo hasta el ${fecha(vence)}.` : ""} ¡Te esperamos!`;
  return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`;
}

export const normalizar = (s: string) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
export const tamano = (b: number | null) => (b == null ? "" : b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.ceil(b / 1024)} KB`);
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
