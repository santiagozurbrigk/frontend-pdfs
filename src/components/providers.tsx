"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabaseNavegador } from "@/lib/supabase/client";
import type { Perfil } from "@/lib/tipos";

type Sesion = { user: User | null; perfil: Perfil | null; cargando: boolean; refrescar: () => Promise<void>; salir: () => Promise<void> };
const SesionCtx = createContext<Sesion | null>(null);

export function Providers({ children }: { children: React.ReactNode }) {
  const supabase = supabaseNavegador();
  const [user, setUser] = useState<User | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [cargando, setCargando] = useState(true);

  const cargarPerfil = useCallback(async (u: User | null) => {
    setUser(u);
    if (!u) { setPerfil(null); setCargando(false); return; }
    const { data } = await supabase.from("profiles").select("id,nombre,email,telefono,rol").eq("id", u.id).single();
    setPerfil((data as Perfil) ?? null);
    setCargando(false);
  }, [supabase]);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => cargarPerfil(data.user));
    const { data } = supabase.auth.onAuthStateChange((evento, s) => {
      if (evento === "SIGNED_IN" || evento === "SIGNED_OUT" || evento === "USER_UPDATED") cargarPerfil(s?.user ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, [supabase, cargarPerfil]);

  const sesion = useMemo<Sesion>(() => ({
    user, perfil, cargando,
    refrescar: async () => { const { data } = await supabase.auth.getUser(); await cargarPerfil(data.user); },
    salir: async () => { await supabase.auth.signOut(); window.location.href = "/"; },
  }), [user, perfil, cargando, supabase, cargarPerfil]);

  return <SesionCtx.Provider value={sesion}>{children}</SesionCtx.Provider>;
}

export const useSesion = () => useContext(SesionCtx)!;
