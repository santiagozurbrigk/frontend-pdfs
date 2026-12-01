import "server-only";
import { Resend } from "resend";

const FROM = process.env.EMAIL_FROM || "Impresiones Low Cost <avisos@lowcostimpresiones.com>";
const SITIO = process.env.NEXT_PUBLIC_SITIO || "https://lowcostimpresiones.vercel.app";
const TZ = "America/Argentina/Buenos_Aires";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const fechaLarga = (s: string) => new Date(s).toLocaleDateString("es-AR", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });

// Datos del local (los mismos para Librería e Impresiones)
const LOCAL = { direccion: "Alvarado 3564", horario: "Lunes a viernes de 9 a 17 hs", telefono: "+54 9 2235 02-1723", tel: "+5492235021723" };
const bloqueLocal = (color: string) => `<p style="font-size:14px;line-height:1.6;margin:16px 0 0;padding:12px 14px;background:#f8fafc;border-radius:10px;color:#334155">
<b>Dónde retirarlo:</b> ${LOCAL.direccion}<br><b>Horario:</b> ${LOCAL.horario}<br><b>Teléfono:</b> <a href="tel:${LOCAL.tel}" style="color:${color}">${LOCAL.telefono}</a></p>`;
const textoLocal = `Retiralo en ${LOCAL.direccion}, ${LOCAL.horario.toLowerCase()}. Teléfono: ${LOCAL.telefono}.`;

function plantilla(titulo: string, cuerpo: string) {
  return `<!doctype html><html lang="es"><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#1d4ed8;padding:20px 24px;color:#fff;font-size:18px;font-weight:bold">Impresiones <span style="color:#fde047">Low Cost</span></td></tr>
<tr><td style="padding:24px"><h1 style="margin:0 0 12px;font-size:22px">${titulo}</h1>${cuerpo}</td></tr>
<tr><td style="padding:16px 24px;background:#f8fafc;color:#64748b;font-size:12px">Este email se envió automáticamente, no hace falta responderlo.<br>${LOCAL.direccion} · ${LOCAL.horario} · ${LOCAL.telefono}<br><a href="${SITIO}/mis-pedidos" style="color:#1d4ed8">Ver mis pedidos</a></td></tr>
</table></td></tr></table></body></html>`;
}

type DatosListo = { numero: number; nombre: string; email: string; archivos: string[]; vence_at: string };

export function emailListo(p: DatosListo) {
  const nombre = esc(p.nombre.split(" ")[0] || "");
  const vence = fechaLarga(p.vence_at);
  const lista = p.archivos.map((a) => `<li>${esc(a)}</li>`).join("");
  return {
    from: FROM, to: p.email,
    subject: `Tu pedido #${p.numero} está listo para retirar`,
    html: plantilla(`¡Hola ${nombre}! Tu pedido #${p.numero} está listo`,
      `<p style="font-size:15px;line-height:1.5;margin:0 0 8px">Ya podés pasar a retirarlo por el local. Mencioná el número de pedido <b>#${p.numero}</b>.</p>
<ul style="font-size:14px;color:#334155;margin:8px 0 16px;padding-left:20px">${lista}</ul>
<p style="font-size:15px;line-height:1.5;margin:0;padding:12px 14px;background:#fef9c3;border-radius:10px">
<b>Tenés 30 días para retirarlo: hasta el ${vence}.</b> Pasado ese plazo el pedido vence y se descarta.</p>${bloqueLocal("#1d4ed8")}`),
    text: `¡Hola ${p.nombre}! Tu pedido #${p.numero} de Impresiones Low Cost está listo para retirar. Tenés 30 días para retirarlo: hasta el ${vence}. Pasado ese plazo el pedido vence y se descarta. ${textoLocal}`,
  };
}

export async function enviarVarios(emails: ReturnType<typeof emailListo>[]) {
  if (!emails.length) return { enviados: 0 };
  if (!process.env.RESEND_API_KEY) { console.warn("RESEND_API_KEY no configurada"); return { enviados: 0 }; }
  let enviados = 0;
  for (let i = 0; i < emails.length; i += 100) {
    const lote = emails.slice(i, i + 100);
    const { error } = await new Resend(process.env.RESEND_API_KEY).batch.send(lote);
    if (error) console.error("Error enviando emails", error); else enviados += lote.length;
  }
  return { enviados };
}
