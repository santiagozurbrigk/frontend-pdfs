"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/client";
import { Aviso, Boton, Campo } from "@/components/ui";
import { CajaAuth, LinkTexto, traducirError } from "@/components/caja-auth";

export default function Page() { return <Suspense><Ingresar /></Suspense>; }

function Ingresar() {
  const params = useSearchParams();
  const volver = params.get("volver") || "/";
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setCargando(true);
    const { error } = await supabaseNavegador().auth.signInWithPassword({ email: email.trim().toLowerCase(), password: clave });
    if (error) { setError(traducirError(error.message)); setCargando(false); return; }
    window.location.href = volver.startsWith("/") ? volver : "/";
  }

  return (
    <CajaAuth titulo="Ingresar" subtitulo="Usá el mismo email y contraseña de siempre." pie={<>¿No tenés cuenta? <LinkTexto href="/registro">Registrate</LinkTexto></>}>
      <form onSubmit={enviar} className="space-y-4">
        {params.get("clave") === "ok" && <Aviso tipo="ok">Contraseña actualizada. Ya podés ingresar.</Aviso>}
        {error && <Aviso>{error}</Aviso>}
        <Campo etiqueta="Email" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Campo etiqueta="Contraseña" type="password" autoComplete="current-password" required value={clave} onChange={(e) => setClave(e.target.value)} />
        <div className="text-right text-sm"><LinkTexto href="/recuperar">¿Olvidaste tu contraseña?</LinkTexto></div>
        <Boton type="submit" tam="lg" className="w-full" cargando={cargando}>Ingresar</Boton>
      </form>
    </CajaAuth>
  );
}
