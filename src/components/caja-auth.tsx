import Link from "next/link";

export function CajaAuth({ titulo, subtitulo, children, pie }: { titulo: string; subtitulo?: string; children: React.ReactNode; pie?: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-md py-6">
      <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight">{titulo}</h1>
        {subtitulo && <p className="mt-1 text-sm text-slate-500">{subtitulo}</p>}
        <div className="mt-6">{children}</div>
      </div>
      {pie && <div className="mt-5 text-center text-sm text-slate-600">{pie}</div>}
    </div>
  );
}

export const LinkTexto = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="font-semibold text-blue-600 hover:text-blue-700">{children}</Link>
);

export function traducirError(m?: string) {
  if (!m) return "Ocurrió un error. Probá de nuevo.";
  if (/invalid login credentials/i.test(m)) return "Email o contraseña incorrectos.";
  if (/already registered|already been registered/i.test(m)) return "Ya existe una cuenta con ese email. Probá ingresar o recuperar la contraseña.";
  if (/password should be at least/i.test(m)) return "La contraseña tiene que tener al menos 6 caracteres.";
  if (/rate limit|too many/i.test(m)) return "Demasiados intentos. Esperá unos minutos y probá de nuevo.";
  if (/email not confirmed/i.test(m)) return "Tenés que confirmar tu email antes de ingresar. Revisá tu casilla.";
  if (/same password|different from the old/i.test(m)) return "La nueva contraseña tiene que ser distinta de la anterior.";
  return m;
}
