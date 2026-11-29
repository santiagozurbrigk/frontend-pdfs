"use client";

import type { Estado } from "./tipos";

export async function cambiarEstado(ids: number[], estado: Estado) {
  const r = await fetch("/api/pedidos/estado", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, estado }) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || "No se pudo cambiar el estado");
  return j as { cambiados: number; avisados: number; sinEmail: number[] };
}

export async function reenviarAviso(ids: number[]) {
  const r = await fetch("/api/pedidos/estado", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, soloAvisar: true }) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || "No se pudo avisar");
  return j as { avisados: number };
}

export const imprimirEtiquetas = (numeros: number[]) =>
  window.open(`/panel/imprimir/etiquetas?n=${numeros.join(",")}`, "_blank");
