"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/client";
import { Spinner } from "@/components/ui";
import { IconoCheck, IconoX } from "@/components/iconos";
import type { Estado } from "@/lib/tipos";

export default function Page() { return <Suspense><Pago /></Suspense>; }

// Mercado Pago vuelve acá. El estado real lo marca el aviso de Mercado Pago (webhook): esta página lo espera unos segundos.
function Pago() {
  const params = useSearchParams();
  const numero = Number(params.get("pedido"));
  const estadoMp = params.get("status") ?? params.get("collection_status");
  const [estado, setEstado] = useState<Estado | null>(null);

  useEffect(() => {
    if (!numero) return;
    const supabase = supabaseNavegador();
    let intentos = 0;
    const revisar = async () => {
      const { data } = await supabase.from("orders").select("estado").eq("numero", numero).single();
      const e = (data?.estado as Estado) ?? null;
      setEstado(e);
      if (e === "esperando_pago" && estadoMp === "approved" && intentos++ < 15) setTimeout(revisar, 2000);
    };
    revisar();
  }, [numero, estadoMp]);

  const pagado = estado && estado !== "esperando_pago" && estado !== "cancelado";
  const rechazado = estadoMp === "rejected" || estadoMp === "failure" || estadoMp === "null";

  return (
    <div className="mx-auto max-w-md py-10 text-center">
      {pagado ? (
        <>
          <div className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-100 text-emerald-600"><IconoCheck className="size-8" /></div>
          <h1 className="mt-5 text-2xl font-bold">¡Pago recibido!</h1>
          <p className="mt-2 text-slate-600">Tu pedido #{numero} ya está en la cola de impresión. Te avisamos por email cuando esté listo.</p>
        </>
      ) : rechazado ? (
        <>
          <div className="mx-auto grid size-16 place-items-center rounded-full bg-rose-100 text-rose-600"><IconoX className="size-8" /></div>
          <h1 className="mt-5 text-2xl font-bold">El pago no se completó</h1>
          <p className="mt-2 text-slate-600">Podés intentarlo de nuevo desde &quot;Mis pedidos&quot; con otro medio de pago.</p>
        </>
      ) : (
        <>
          <Spinner className="mx-auto size-10 text-blue-700" />
          <h1 className="mt-5 text-2xl font-bold">Confirmando el pago…</h1>
          <p className="mt-2 text-slate-600">{estadoMp === "pending" || estadoMp === "in_process" ? "Mercado Pago está procesando el pago. Te avisamos por email cuando se acredite." : "Esto puede tardar unos segundos."}</p>
        </>
      )}
      <Link href="/mis-pedidos" className="mt-6 inline-flex h-11 items-center rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white">Ver mis pedidos</Link>
    </div>
  );
}
