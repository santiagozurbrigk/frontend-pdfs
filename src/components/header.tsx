"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useSesion } from "./providers";
import { IconoMenu, IconoSalir, IconoUsuario, IconoX } from "./iconos";
import { cx } from "@/lib/util";

export function Header() {
  const { perfil, user, salir } = useSesion();
  const ruta = usePathname();
  const [abierto, setAbierto] = useState(false);
  if (ruta.startsWith("/panel/imprimir")) return null;
  const staff = perfil?.rol === "admin" || perfil?.rol === "empleado";

  const links = [
    ...(user ? [{ href: "/nuevo-pedido", texto: "Nuevo pedido" }, { href: "/mis-pedidos", texto: "Mis pedidos" }] : []),
    ...(staff ? [{ href: "/panel", texto: "Panel" }] : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur print:hidden">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <Link href="/" className="flex items-center gap-2 font-bold tracking-tight text-slate-900">
          <Image src="/logo.jpg" alt="" width={40} height={40} className="size-10 rounded-xl" priority />
          <span className="leading-tight">Impresiones <span className="text-blue-700">Low Cost</span></span>
        </Link>
        <nav className="ml-6 hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={cx(
              "rounded-lg px-3 py-2 text-sm font-medium transition",
              ruta.startsWith(l.href) ? "bg-blue-50 text-blue-800" : "text-slate-600 hover:bg-slate-100",
            )}>{l.texto}</Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          {user ? (
            <div className="hidden items-center gap-1 md:flex">
              <Link href="/cuenta" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
                <IconoUsuario /> {perfil?.nombre?.split(" ")[0] || "Mi cuenta"}
              </Link>
              <button onClick={salir} aria-label="Salir" className="grid size-10 place-items-center rounded-xl text-slate-500 hover:bg-slate-100"><IconoSalir /></button>
            </div>
          ) : (
            <Link href="/ingresar" className="hidden h-10 items-center rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800 md:inline-flex">Ingresar</Link>
          )}
          <button onClick={() => setAbierto(!abierto)} aria-label="Menú" className="grid size-10 place-items-center rounded-xl text-slate-700 hover:bg-slate-100 md:hidden">
            {abierto ? <IconoX /> : <IconoMenu />}
          </button>
        </div>
      </div>
      {abierto && (
        <nav className="border-t border-slate-200 bg-white px-4 py-3 md:hidden" onClick={() => setAbierto(false)}>
          {links.map((l) => <Link key={l.href} href={l.href} className="block rounded-lg px-3 py-3 font-medium text-slate-700 hover:bg-slate-100">{l.texto}</Link>)}
          {user ? (
            <>
              <Link href="/cuenta" className="block rounded-lg px-3 py-3 font-medium text-slate-700 hover:bg-slate-100">Mi cuenta</Link>
              <button onClick={salir} className="block w-full rounded-lg px-3 py-3 text-left font-medium text-rose-700 hover:bg-rose-50">Salir</button>
            </>
          ) : (
            <Link href="/ingresar" className="mt-2 block rounded-xl bg-blue-700 px-3 py-3 text-center font-semibold text-white">Ingresar</Link>
          )}
        </nav>
      )}
    </header>
  );
}
