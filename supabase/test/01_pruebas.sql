\set ON_ERROR_STOP 1
-- Usuarios: un admin y dos clientes
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a', 'admin@x.com', '{"nombre":"Admin","telefono":"2235000000"}'),
 ('00000000-0000-0000-0000-00000000000b', 'ana@x.com', '{"nombre":"Ana Pérez","telefono":"223 546-7967"}'),
 ('00000000-0000-0000-0000-00000000000c', 'beto@x.com', '{"nombre":"Beto","telefono":"2234111111"}');
update public.profiles set rol = 'admin' where email = 'admin@x.com';

select 'precio 195 pág doble faz anillado' as prueba, public.calcular_precio('doble_faz','anillado',195,1,1) = 14200 as ok;
select 'precio 2 archivos x 3 copias simple abrochado', public.calcular_precio('simple_faz','abrochado',10,3,2) = 80*10*3;

insert into public.orders (user_id, estado, tipo_impresion, acabado, copias, paginas, total)
values ('00000000-0000-0000-0000-00000000000b','pendiente','doble_faz','anillado',1,195,14200),
       ('00000000-0000-0000-0000-00000000000c','esperando_pago','simple_faz','sin_acabado',1,5,400);

-- Cliente Ana: ve solo lo suyo y no puede usar funciones del personal
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', false);
select 'ana ve solo su pedido', (select count(*) from public.orders) = 1;
select 'ana ve solo su perfil', (select count(*) from public.profiles) = 1;
do $$ begin perform public.cambiar_estado(array[1::bigint], 'listo'); raise exception 'NO DEBERIA'; exception when others then
  if sqlerrm = 'NO DEBERIA' then raise; end if; end $$;
select 'ana no puede cambiar estados', true;
do $$ begin update public.profiles set rol = 'admin' where id = auth.uid(); raise exception 'NO DEBERIA'; exception when others then
  if sqlerrm = 'NO DEBERIA' then raise; end if; end $$;
select 'ana no se puede hacer admin', (select rol from public.profiles where id = auth.uid()) = 'cliente';
-- Beto cancela su pedido sin pagar
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c"}', false);
select public.cancelar_pedido(2);
select 'beto cancelo impago', (select estado from public.orders where id = 2) = 'cancelado';

-- Admin
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', false);
select 'admin ve todo', (select count(*) from public.orders) = 2;
select 'pasa a listo con vencimiento', (select count(*) from public.cambiar_estado(array[1::bigint], 'listo')) = 1;
select 'vence en 30 dias', (select (vence_at - listo_at) = interval '30 days' from public.orders where id = 1);
select 'busca por celular con guiones', (public.buscar_pedidos('5467967'))->>'total' = '1';
select 'busca por nombre sin acento', (public.buscar_pedidos('perez'))->>'total' = '1';
select 'busca por numero', (public.buscar_pedidos('1'))->>'total' = '1';
select 'entrega', (select count(*) from public.cambiar_estado(array[1::bigint], 'entregado')) = 1;
select 'reporte del dia', (public.reporte_entregas(public.dia_ar(now())))->>'cantidad' = '1';
select 'estadisticas', (public.estadisticas(current_date - 1, current_date + 1))->>'pedidos' = '1';
reset role;
