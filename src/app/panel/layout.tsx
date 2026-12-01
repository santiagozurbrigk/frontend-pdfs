"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSesion } from "@/components/providers";
import { Spinner, Vacio } from "@/components/ui";
import { IconoCaja, IconoEscaner, IconoGrafico, IconoPrecio, IconoCheck, IconoUsuario } from "@/components/iconos";
import { cx } from "@/lib/util";

const SECCIONES = [
  { href: "/panel", texto: "Pedidos", icono: IconoCaja, admin: false },
  { href: "/panel/escanear", texto: "Escanear", icono: IconoEscaner, admin: false },
  { href: "/panel/entregas", texto: "Entregas del día", icono: IconoCheck, admin: false },
  { href: "/panel/estadisticas", texto: "Estadísticas", icono: IconoGrafico, admin: true },
  { href: "/panel/usuarios", texto: "Usuarios", icono: IconoUsuario, admin: true },
  { href: "/panel/precios", texto: "Precios", icono: IconoPrecio, admin: true },
];

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  const { perfil, cargando } = useSesion();
  const ruta = usePathname();
  if (ruta.startsWith("/panel/imprimir")) return <>{children}</>;
  if (cargando) return <div className="grid place-items-center py-20 text-slate-400"><Spinner className="size-6" /></div>;
  if (perfil?.rol !== "admin" && perfil?.rol !== "empleado") return <Vacio titulo="Sin acceso" texto="Esta sección es solo para el personal del local." />;
  const secciones = SECCIONES.filter((s) => !s.admin || perfil.rol === "admin");
  const seccion = secciones.find((s) => s.href === ruta);
  if (seccion?.admin === true && perfil.rol !== "admin") return <Vacio titulo="Sin acceso" />;

  return (
    <div className="lg:grid lg:grid-cols-[210px_minmax(0,1fr)] lg:gap-8">
      <nav className="-mx-4 mb-5 flex gap-1 overflow-x-auto px-4 pb-1 print:hidden lg:mx-0 lg:mb-0 lg:flex-col lg:overflow-visible lg:px-0">
        <p className="mb-2 hidden px-3 text-xs font-semibold uppercase tracking-wider text-slate-400 lg:block">{perfil.rol === "admin" ? "Administración" : "Panel del local"}</p>
        {secciones.map((s) => (
          <Link key={s.href} href={s.href} className={cx(
            "flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition",
            ruta === s.href ? "bg-blue-600 text-white shadow-sm" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100 lg:bg-transparent lg:ring-0",
          )}>
            <s.icono className="size-4.5" /> {s.texto}
          </Link>
        ))}
      </nav>
      <section className="min-w-0">{children}</section>
    </div>
  );
}
