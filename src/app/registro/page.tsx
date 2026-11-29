"use client";

import { useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/client";
import { Aviso, Boton, Campo } from "@/components/ui";
import { CajaAuth, LinkTexto, traducirError } from "@/components/caja-auth";

export default function Page() {
  const [f, setF] = useState({ nombre: "", email: "", telefono: "", clave: "" });
  const [error, setError] = useState("");
  const [ok, setOk] = useState(false);
  const [cargando, setCargando] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (f.telefono.replace(/\D/g, "").length < 8) { setError("Ingresá un teléfono válido, con característica (ej: 223 5467967)."); return; }
    setCargando(true);
    const { data, error } = await supabaseNavegador().auth.signUp({
      email: f.email.trim().toLowerCase(),
      password: f.clave,
      options: {
        data: { nombre: f.nombre.trim(), telefono: f.telefono.trim() },
        emailRedirectTo: `${location.origin}/auth/confirm?next=/`,
      },
    });
    setCargando(false);
    if (error) { setError(traducirError(error.message)); return; }
    if (data.session) { window.location.href = "/"; return; }
    setOk(true);
  }

  if (ok) return (
    <CajaAuth titulo="Revisá tu email" subtitulo={`Te mandamos un link a ${f.email} para confirmar tu cuenta.`}>
      <Aviso tipo="info">Si no lo ves en unos minutos, buscalo en la carpeta de spam o promociones.</Aviso>
    </CajaAuth>
  );

  return (
    <CajaAuth titulo="Crear cuenta" subtitulo="Para mandar tus archivos a imprimir y seguir tus pedidos." pie={<>¿Ya tenés cuenta? <LinkTexto href="/ingresar">Ingresá</LinkTexto></>}>
      <form onSubmit={enviar} className="space-y-4">
        {error && <Aviso>{error}</Aviso>}
        <Campo etiqueta="Nombre y apellido" autoComplete="name" required value={f.nombre} onChange={set("nombre")} />
        <Campo etiqueta="Email" type="email" autoComplete="email" inputMode="email" required value={f.email} onChange={set("email")} />
        <Campo etiqueta="Celular" type="tel" autoComplete="tel" inputMode="tel" required placeholder="223 5467967" ayuda="Con característica, sin 0 ni 15. Lo usamos para avisarte." value={f.telefono} onChange={set("telefono")} />
        <Campo etiqueta="Contraseña" type="password" autoComplete="new-password" minLength={6} required value={f.clave} onChange={set("clave")} ayuda="Mínimo 6 caracteres." />
        <Boton type="submit" tam="lg" className="w-full" cargando={cargando}>Crear cuenta</Boton>
      </form>
    </CajaAuth>
  );
}
