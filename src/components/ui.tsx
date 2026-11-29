import { cx, ESTADOS } from "@/lib/util";
import type { Estado } from "@/lib/tipos";

type BotonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: "primario" | "secundario" | "peligro" | "fantasma" | "exito"; tam?: "sm" | "md" | "lg"; cargando?: boolean;
};
export function Boton({ variante = "primario", tam = "md", cargando, className, children, disabled, ...p }: BotonProps) {
  return (
    <button
      {...p}
      disabled={disabled || cargando}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500",
        tam === "sm" && "h-9 px-3 text-sm",
        tam === "md" && "h-11 px-4 text-sm",
        tam === "lg" && "h-12 px-6 text-base",
        variante === "primario" && "bg-blue-600 text-white shadow-sm hover:bg-blue-700",
        variante === "exito" && "bg-emerald-600 text-white shadow-sm hover:bg-emerald-700",
        variante === "secundario" && "bg-white text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50",
        variante === "peligro" && "bg-white text-rose-700 ring-1 ring-rose-300 hover:bg-rose-50",
        variante === "fantasma" && "text-slate-600 hover:bg-slate-100",
        className,
      )}
    >
      {cargando && <Spinner />}
      {children}
    </button>
  );
}

export function Campo({ etiqueta, ayuda, error, className, ...p }: React.InputHTMLAttributes<HTMLInputElement> & { etiqueta?: string; ayuda?: string; error?: string }) {
  return (
    <label className={cx("block", className)}>
      {etiqueta && <span className="mb-1.5 block text-sm font-medium text-slate-700">{etiqueta}</span>}
      <input
        {...p}
        className={cx(
          "h-11 w-full rounded-xl border bg-white px-3.5 text-[15px] text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100",
          error ? "border-rose-400" : "border-slate-300",
        )}
      />
      {error ? <span className="mt-1 block text-sm text-rose-600">{error}</span> : ayuda && <span className="mt-1 block text-xs text-slate-500">{ayuda}</span>}
    </label>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cx("inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent", className)} aria-hidden />;
}

export function EstadoChip({ estado }: { estado: Estado }) {
  const e = ESTADOS[estado];
  return <span className={cx("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset whitespace-nowrap", e.clase)}>{e.texto}</span>;
}

export function Tarjeta({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cx("rounded-2xl bg-white ring-1 ring-slate-200 shadow-sm", className)}>{children}</div>;
}

export function Vacio({ titulo, texto, children }: { titulo: string; texto?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-300 px-6 py-14 text-center">
      <p className="text-base font-semibold text-slate-800">{titulo}</p>
      {texto && <p className="max-w-sm text-sm text-slate-500">{texto}</p>}
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}

export function Aviso({ tipo = "error", children }: { tipo?: "error" | "ok" | "info"; children: React.ReactNode }) {
  return (
    <div role={tipo === "error" ? "alert" : "status"} className={cx(
      "rounded-xl px-4 py-3 text-sm",
      tipo === "error" && "bg-rose-50 text-rose-800 ring-1 ring-rose-200",
      tipo === "ok" && "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
      tipo === "info" && "bg-blue-50 text-blue-800 ring-1 ring-blue-200",
    )}>{children}</div>
  );
}
