export type Rol = "cliente" | "empleado" | "admin";
export type Estado = "esperando_pago" | "pendiente" | "en_proceso" | "listo" | "entregado" | "vencido" | "cancelado";
export type TipoImpresion = "simple_faz" | "doble_faz" | "doble_faz_2pag";
export type Acabado = "anillado" | "abrochado" | "sin_acabado";

export type Perfil = { id: string; nombre: string; email: string; telefono: string; rol: Rol };

export type Archivo = { id: number; nombre: string; ruta: string | null; url: string | null; paginas: number | null; paginas_manual?: boolean; tamano: number | null };

export type Pedido = {
  id: number; numero: number; user_id: string; estado: Estado;
  tipo_impresion: TipoImpresion; acabado: Acabado; copias: number; paginas: number; total: number; observaciones: string;
  created_at: string; pagado_at: string | null; listo_at: string | null; vence_at: string | null;
  entregado_at: string | null; cancelado_at: string | null; notificado_at: string | null; archivos_borrados_at: string | null;
  archivos: Archivo[];
  cliente?: { nombre: string; email: string; telefono: string };
  entregado_por_nombre?: string | null;
};

export type Precios = Record<string, number>;
