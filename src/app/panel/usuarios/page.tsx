"use client";

import { useEffect, useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/client";
import type { Perfil, Rol } from "@/lib/tipos";
import { fecha } from "@/lib/util";
import { Aviso, Tarjeta, Vacio } from "@/components/ui";
import { IconoBuscar } from "@/components/iconos";
import { useSesion } from "@/components/providers";

type Fila = Perfil & { created_at: string };

export default function Usuarios() {
  const supabase = supabaseNavegador();
  const { perfil: yo } = useSesion();
  const [q, setQ] = useState("");
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const t = setTimeout(async () => {
      let c = supabase.from("profiles").select("id,nombre,email,telefono,rol,created_at").order("created_at", { ascending: false }).limit(100);
      const texto = q.trim().replace(/[,()%*\\]/g, " ").trim(); // sin caracteres especiales del filtro
      if (texto) {
        const digitos = texto.replace(/\D/g, "");
        c = digitos.length >= 4 && digitos.length === texto.replace(/[\s-]/g, "").length
          ? c.ilike("telefono", `%${digitos}%`)
          : c.or(`nombre.ilike.%${texto}%,email.ilike.%${texto}%`);
      }
      const { data } = await c;
      setFilas((data as Fila[]) ?? []);
    }, 250);
    return () => clearTimeout(t);
  }, [q, supabase]);

  async function cambiarRol(f: Fila, rol: Rol) {
    setMsg("");
    const { error } = await supabase.from("profiles").update({ rol }).eq("id", f.id);
    if (error) { setMsg(error.message); return; }
    setFilas((fs) => fs?.map((x) => (x.id === f.id ? { ...x, rol } : x)) ?? null);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Usuarios</h1>
      <div className="relative">
        <IconoBuscar className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder="Celular, nombre o email" className="h-12 w-full rounded-xl border border-slate-300 bg-white pl-11 pr-3 outline-none focus:border-blue-500" />
      </div>
      {msg && <Aviso>{msg}</Aviso>}
      {!filas ? <div className="h-40 animate-pulse rounded-2xl bg-slate-200" /> : filas.length === 0 ? <Vacio titulo="No hay usuarios con ese dato" /> : (
        <Tarjeta className="divide-y divide-slate-100">
          {filas.map((f) => (
            <div key={f.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{f.nombre} <span className="font-normal tabular-nums text-slate-600">{f.telefono}</span></p>
                <p className="truncate text-xs text-slate-500">{f.email} · desde {fecha(f.created_at)}</p>
              </div>
              <select value={f.rol} disabled={f.id === yo?.id} onChange={(e) => cambiarRol(f, e.target.value as Rol)} aria-label={`Rol de ${f.nombre}`}
                className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm disabled:opacity-60">
                <option value="cliente">Cliente</option><option value="empleado">Empleado</option><option value="admin">Admin</option>
              </select>
            </div>
          ))}
        </Tarjeta>
      )}
    </div>
  );
}
