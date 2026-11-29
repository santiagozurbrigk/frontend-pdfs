"use client";

import { useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/client";
import { Aviso, Boton, Campo } from "@/components/ui";
import { CajaAuth, LinkTexto, traducirError } from "@/components/caja-auth";
import { useSesion } from "@/components/providers";

export default function Page() {
  const { user, cargando: cargandoSesion } = useSesion();
  const [clave, setClave] = useState("");
  const [repetir, setRepetir] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (clave !== repetir) { setError("Las contraseñas no coinciden."); return; }
    setError(""); setCargando(true);
    const supabase = supabaseNavegador();
    const { error } = await supabase.auth.updateUser({ password: clave });
    if (error) { setError(traducirError(error.message)); setCargando(false); return; }
    await supabase.auth.signOut();
    window.location.href = "/ingresar?clave=ok";
  }

  if (!cargandoSesion && !user) return (
    <CajaAuth titulo="El link venció" subtitulo="Por seguridad, el link para cambiar la contraseña dura poco tiempo.">
      <LinkTexto href="/recuperar">Pedir un link nuevo</LinkTexto>
    </CajaAuth>
  );

  return (
    <CajaAuth titulo="Elegí tu nueva contraseña">
      <form onSubmit={enviar} className="space-y-4">
        {error && <Aviso>{error}</Aviso>}
        <Campo etiqueta="Nueva contraseña" type="password" autoComplete="new-password" minLength={6} required value={clave} onChange={(e) => setClave(e.target.value)} />
        <Campo etiqueta="Repetila" type="password" autoComplete="new-password" minLength={6} required value={repetir} onChange={(e) => setRepetir(e.target.value)} />
        <Boton type="submit" tam="lg" className="w-full" cargando={cargando}>Guardar contraseña</Boton>
      </form>
    </CajaAuth>
  );
}
