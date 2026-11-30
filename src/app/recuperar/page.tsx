"use client";

import { useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/client";
import { Aviso, Boton, Campo } from "@/components/ui";
import { CajaAuth, LinkTexto, traducirError } from "@/components/caja-auth";

export default function Page() {
  const [email, setEmail] = useState("");
  const [estado, setEstado] = useState<"" | "cargando" | "ok">("");
  const [error, setError] = useState("");

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setEstado("cargando");
    const { error } = await supabaseNavegador().auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${location.origin}/auth/confirm`, // la plantilla agrega ?token_hash=...&type=recovery
    });
    if (error) { setError(traducirError(error.message)); setEstado(""); return; }
    setEstado("ok");
  }

  return (
    <CajaAuth titulo="Recuperar contraseña" subtitulo="Te mandamos un link para elegir una contraseña nueva." pie={<LinkTexto href="/ingresar">Volver a ingresar</LinkTexto>}>
      {estado === "ok" ? (
        <Aviso tipo="ok">Si <b>{email}</b> tiene una cuenta, en unos minutos te llega un email con el link. Revisá también spam o promociones.</Aviso>
      ) : (
        <form onSubmit={enviar} className="space-y-4">
          {error && <Aviso>{error}</Aviso>}
          <Campo etiqueta="Email de tu cuenta" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Boton type="submit" tam="lg" className="w-full" cargando={estado === "cargando"}>Enviar link</Boton>
        </form>
      )}
    </CajaAuth>
  );
}
