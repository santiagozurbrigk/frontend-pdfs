-- Esquema del sistema de PDFs (Impresiones Low Cost)
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

create or replace function public.normalizar(t text) returns text
language sql immutable parallel safe set search_path = '' as
$$ select lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(t, ''))) $$;

create or replace function public.dia_ar(t timestamptz) returns date
language sql immutable parallel safe set search_path = '' as
$$ select (t at time zone 'America/Argentina/Buenos_Aires')::date $$;

-- ---------- Perfiles ----------
create type public.rol as enum ('cliente', 'empleado', 'admin');
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null default '',
  email text not null default '',
  telefono text not null default '',
  rol public.rol not null default 'cliente',
  legacy_id integer unique,
  created_at timestamptz not null default now()
);

create or replace function public.mi_rol() returns public.rol
language sql stable security definer set search_path = '' as $$ select rol from public.profiles where id = auth.uid() $$;
create or replace function public.es_staff() returns boolean
language sql stable security definer set search_path = '' as $$ select coalesce(public.mi_rol() in ('empleado', 'admin'), false) $$;
create or replace function public.es_admin() returns boolean
language sql stable security definer set search_path = '' as $$ select coalesce(public.mi_rol() = 'admin', false) $$;

create or replace function public.crear_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, nombre, email, telefono, legacy_id, created_at)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'nombre', ''), coalesce(new.email, ''),
          coalesce(new.raw_user_meta_data ->> 'telefono', ''), (new.raw_app_meta_data ->> 'legacy_id')::int,
          coalesce(new.created_at, now()))
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.crear_perfil() from public, anon, authenticated;
create trigger al_crear_usuario after insert on auth.users for each row execute function public.crear_perfil();

-- ---------- Precios ----------
create table public.precios (
  clave text primary key,
  etiqueta text not null,
  valor numeric(12, 2) not null check (valor >= 0),
  updated_at timestamptz not null default now()
);
insert into public.precios (clave, etiqueta, valor) values
  ('simple_faz', 'Simple faz (por página)', 80),
  ('doble_faz', 'Doble faz (por página)', 60),
  ('doble_faz_2pag', 'Doble faz, 2 páginas por carilla (por página)', 60),
  ('anillado', 'Anillado (por archivo y por copia)', 2500),
  ('abrochado', 'Abrochado (por archivo y por copia)', 0);

-- Precio del pedido: páginas x copias x precio por página + acabado x archivos x copias.
create or replace function public.calcular_precio(tipo text, acabado text, paginas int, copias int, archivos int)
returns numeric
language sql stable set search_path = '' as $$
  select coalesce((select valor from public.precios where clave = tipo), 0) * paginas * copias
       + coalesce((select valor from public.precios where clave = acabado), 0) * archivos * copias
$$;

-- ---------- Pedidos ----------
create type public.estado_pedido as enum ('esperando_pago', 'pendiente', 'en_proceso', 'listo', 'entregado', 'vencido', 'cancelado');
create sequence public.order_number_seq start 1;

create table public.orders (
  id bigint generated always as identity primary key,
  numero integer not null unique default nextval('public.order_number_seq'),
  user_id uuid not null references public.profiles (id),
  estado public.estado_pedido not null default 'esperando_pago',
  tipo_impresion text not null check (tipo_impresion in ('simple_faz', 'doble_faz', 'doble_faz_2pag')),
  acabado text not null check (acabado in ('anillado', 'abrochado', 'sin_acabado')),
  copias integer not null check (copias between 1 and 500),
  paginas integer not null check (paginas > 0),
  total numeric(12, 2) not null,
  observaciones text not null default '',
  created_at timestamptz not null default now(),
  pagado_at timestamptz,
  pago_id text,
  pago_detalle jsonb,
  listo_at timestamptz,
  vence_at timestamptz,  -- listo_at + 30 días; al llegar pasa a "vencido"
  entregado_at timestamptz,
  entregado_por uuid references auth.users (id),
  cancelado_at timestamptz,
  notificado_at timestamptz,
  archivos_borrados_at timestamptz,
  legacy_id integer unique
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_estado_idx on public.orders (estado, created_at desc);
create index orders_dia_idx on public.orders (public.dia_ar(created_at));
create index orders_dia_entrega_idx on public.orders (public.dia_ar(entregado_at)) where entregado_at is not null;

create table public.order_files (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders (id) on delete cascade,
  nombre text not null,
  ruta text,          -- ruta en el bucket "archivos" (pedidos nuevos)
  url text,           -- link de S3 (pedidos del sistema viejo)
  paginas integer,
  paginas_manual boolean not null default false,  -- el cliente cargó las páginas porque el PDF no se pudo leer
  tamano bigint
);
create index order_files_order_idx on public.order_files (order_id);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders (id) on delete cascade,
  estado public.estado_pedido not null,
  hecho_por uuid references auth.users (id),
  created_at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id);

-- Facturación diaria del sistema viejo (histórico, solo lectura)
create table public.facturacion_historica (fecha date primary key, monto numeric(12, 2) not null);

-- ---------- Seguridad (RLS) ----------
alter table public.profiles enable row level security;
alter table public.precios enable row level security;
alter table public.orders enable row level security;
alter table public.order_files enable row level security;
alter table public.order_events enable row level security;
alter table public.facturacion_historica enable row level security;

create policy perfil_ver on public.profiles for select using (id = (select auth.uid()) or (select public.es_staff()));
create policy perfil_editar_propio on public.profiles for update using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and rol = (select public.mi_rol()));
create policy perfil_admin on public.profiles for update using ((select public.es_admin()));

create policy precios_ver on public.precios for select using (true);
create policy precios_admin on public.precios for update using ((select public.es_admin())) with check ((select public.es_admin()));

create policy pedidos_ver on public.orders for select using (user_id = (select auth.uid()) or (select public.es_staff()));
create policy pedidos_staff on public.orders for update using ((select public.es_staff())) with check ((select public.es_staff()));
create policy archivos_ver on public.order_files for select
  using ((select public.es_staff()) or exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));
create policy eventos_ver on public.order_events for select using ((select public.es_staff()));
create policy facturacion_ver on public.facturacion_historica for select using ((select public.es_admin()));
-- Los pedidos se crean desde la función "crear-pedido" (cuenta páginas en el servidor y calcula el precio).

-- ---------- Almacenamiento de archivos ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('archivos', 'archivos', false, 104857600, array['application/pdf'])
on conflict (id) do nothing;
-- Cada cliente sube a su carpeta (archivos/<su id>/...). El personal puede leer todo.
create policy archivos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'archivos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy archivos_leer on storage.objects for select to authenticated
  using (bucket_id = 'archivos' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.es_staff())));
create policy archivos_borrar_propios on storage.objects for delete to authenticated
  using (bucket_id = 'archivos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------- Funciones ----------
create or replace function public.cancelar_pedido(pedido_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.orders set estado = 'cancelado', cancelado_at = now()
  where id = pedido_id and user_id = auth.uid() and estado = 'esperando_pago';
  if not found then raise exception 'Solo se pueden cancelar pedidos que todavía no se pagaron'; end if;
  insert into public.order_events (order_id, estado, hecho_por) values (pedido_id, 'cancelado', auth.uid());
end $$;

create or replace function public.cambiar_estado(pedido_ids bigint[], nuevo public.estado_pedido)
returns setof public.orders
language plpgsql security definer set search_path = '' as $$
begin
  if not public.es_staff() then raise exception 'Sin permiso'; end if;
  if nuevo = 'esperando_pago' then raise exception 'Estado inválido'; end if;
  insert into public.order_events (order_id, estado, hecho_por)
    select o.id, nuevo, auth.uid() from public.orders o where o.id = any (pedido_ids) and o.estado <> nuevo and o.estado <> 'esperando_pago';
  return query
  update public.orders o set
    estado = nuevo,
    listo_at = case when nuevo = 'listo' then now() else o.listo_at end,
    vence_at = case when nuevo = 'listo' then now() + interval '30 days' else o.vence_at end,
    entregado_at = case when nuevo = 'entregado' then now() else o.entregado_at end,
    entregado_por = case when nuevo = 'entregado' then auth.uid() else o.entregado_por end,
    cancelado_at = case when nuevo = 'cancelado' then now() else o.cancelado_at end
  where o.id = any (pedido_ids) and o.estado <> nuevo and o.estado <> 'esperando_pago'
  returning o.*;
end $$;

create or replace function public.pedido_json(o public.orders) returns jsonb
language sql stable set search_path = '' as $$
  select to_jsonb(o) || jsonb_build_object(
    'cliente', (select jsonb_build_object('nombre', p.nombre, 'email', p.email, 'telefono', p.telefono) from public.profiles p where p.id = o.user_id),
    'archivos', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'nombre', f.nombre, 'ruta', f.ruta, 'url', f.url, 'paginas', f.paginas, 'paginas_manual', f.paginas_manual, 'tamano', f.tamano) order by f.id)
                          from public.order_files f where f.order_id = o.id), '[]'::jsonb),
    'entregado_por_nombre', (select p.nombre from public.profiles p where p.id = o.entregado_por))
$$;

-- Búsqueda: número de pedido exacto, o nombre / email / celular (el celular busca solo por dígitos).
create or replace function public.buscar_pedidos(
  q text default '', est public.estado_pedido default null,
  desde date default null, hasta date default null, lim int default 50, off int default 0)
returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  t text := public.normalizar(trim(coalesce(q, '')));
  digitos text := regexp_replace(coalesce(q, ''), '\D', '', 'g');
  res jsonb;
begin
  if not public.es_staff() then raise exception 'Sin permiso'; end if;
  with base as (
    select o.* from public.orders o join public.profiles p on p.id = o.user_id
    where (est is null or o.estado = est) and (est is not null or o.estado <> 'esperando_pago')
      and (desde is null or public.dia_ar(o.created_at) >= desde)
      and (hasta is null or public.dia_ar(o.created_at) <= hasta)
      and (t = ''
           or (digitos <> '' and digitos = trim(q) and length(digitos) <= 7 and o.numero = digitos::int)
           or public.normalizar(p.nombre || ' ' || p.email) like '%' || t || '%'
           or (length(digitos) >= 4 and regexp_replace(p.telefono, '\D', '', 'g') like '%' || digitos || '%')))
  select jsonb_build_object('total', (select count(*) from base),
    'pedidos', coalesce((select jsonb_agg(public.pedido_json(b) order by b.created_at desc)
                         from (select * from base order by created_at desc limit lim offset off) b), '[]'::jsonb))
  into res;
  return res;
end $$;

create or replace function public.pedido_por_numero(n int) returns jsonb
language plpgsql stable set search_path = '' as $$
begin
  if not public.es_staff() then raise exception 'Sin permiso'; end if;
  return (select public.pedido_json(o) from public.orders o where o.numero = n);
end $$;

create or replace function public.reporte_entregas(dia date) returns jsonb
language plpgsql stable set search_path = '' as $$
begin
  if not public.es_staff() then raise exception 'Sin permiso'; end if;
  return (select jsonb_build_object('cantidad', count(*), 'importe', coalesce(sum(o.total), 0),
            'pedidos', coalesce(jsonb_agg(public.pedido_json(o) order by o.entregado_at), '[]'::jsonb))
          from public.orders o where o.estado = 'entregado' and public.dia_ar(o.entregado_at) = dia);
end $$;

create or replace function public.estadisticas(desde date, hasta date) returns jsonb
language plpgsql stable set search_path = '' as $$
begin
  if not public.es_admin() then raise exception 'Sin permiso'; end if;
  return (
    with o as (select * from public.orders where estado not in ('cancelado', 'esperando_pago') and public.dia_ar(created_at) between desde and hasta)
    select jsonb_build_object(
      'pedidos', (select count(*) from o),
      'ventas', (select coalesce(sum(total), 0) from o),
      'ticket_promedio', (select coalesce(round(avg(total)), 0) from o),
      'paginas', (select coalesce(sum(paginas * copias), 0) from o),
      'clientes', (select count(distinct user_id) from o),
      'clientes_nuevos', (select count(*) from public.profiles p where public.dia_ar(p.created_at) between desde and hasta),
      'vencidos', (select count(*) from public.orders x where x.estado = 'vencido' and public.dia_ar(x.vence_at) between desde and hasta),
      'por_estado', (select jsonb_object_agg(estado, n) from (select estado, count(*) n from o group by estado) s),
      'por_dia', coalesce((select jsonb_agg(jsonb_build_object('dia', d, 'pedidos', n, 'ventas', v) order by d)
                 from (select public.dia_ar(created_at) d, count(*) n, sum(total) v from o group by 1) s), '[]'::jsonb),
      'por_tipo', coalesce((select jsonb_agg(jsonb_build_object('tipo', tipo_impresion, 'pedidos', n, 'paginas', pg)) from
                 (select tipo_impresion, count(*) n, sum(paginas * copias) pg from o group by 1) s), '[]'::jsonb),
      'por_acabado', coalesce((select jsonb_agg(jsonb_build_object('acabado', acabado, 'pedidos', n)) from
                 (select acabado, count(*) n from o group by 1) s), '[]'::jsonb),
      'por_hora', coalesce((select jsonb_agg(jsonb_build_object('hora', h, 'pedidos', n) order by h) from
                 (select extract(hour from created_at at time zone 'America/Argentina/Buenos_Aires')::int h, count(*) n from o group by 1) s), '[]'::jsonb),
      'top_clientes', coalesce((select jsonb_agg(jsonb_build_object('nombre', p.nombre, 'telefono', p.telefono, 'pedidos', n, 'total', v) order by v desc) from
                 (select user_id, count(*) n, sum(total) v from o group by 1 order by 3 desc limit 10) s join public.profiles p on p.id = s.user_id), '[]'::jsonb),
      'horas_hasta_listo', (select round(avg(extract(epoch from listo_at - coalesce(pagado_at, created_at)) / 3600)::numeric, 1) from o where listo_at is not null)
    ));
end $$;

grant execute on function public.cancelar_pedido, public.cambiar_estado, public.buscar_pedidos, public.pedido_por_numero,
  public.reporte_entregas, public.estadisticas to authenticated;
revoke execute on function public.cancelar_pedido, public.cambiar_estado, public.buscar_pedidos, public.pedido_por_numero,
  public.reporte_entregas, public.estadisticas from anon, public;
