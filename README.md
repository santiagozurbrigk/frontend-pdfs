# Impresiones Low Cost — pedidos de impresión de PDFs

Next.js en Vercel + Supabase (base, usuarios, archivos y funciones) + Mercado Pago + Resend.

## Piezas

- `src/app` — cliente (inicio, nuevo pedido, mis pedidos, pago, cuenta, login) y `panel/` (empleado y admin).
- `supabase/migrations` — esquema (aplicar en orden). `0002` programa la tarea diaria (completar proyecto y secreto).
- `supabase/functions` — `crear-pedido` (cuenta páginas y calcula precio en el servidor, crea el pago),
  `mp-webhook` (acredita pagos de Mercado Pago), `limpieza` (vencidos a 30 días, impagos a 24 hs, borra archivos).
- `supabase/test` — pruebas del esquema en un Postgres local.
- `scripts/migrar_desde_mysql.py` — genera el SQL para cargar el export del sistema viejo (idempotente).

## Variables

Vercel: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`.
Secretos de funciones (Supabase): `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `RESEND_API_KEY` (opcionales: `EMAIL_FROM`, `SITIO_URL`). La tarea diaria usa una clave en Vault (migración 0003).
Sin `MP_ACCESS_TOKEN` los pedidos entran directo como "pendiente" (sin pago online).
