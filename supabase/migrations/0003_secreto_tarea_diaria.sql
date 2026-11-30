-- La tarea diaria se autentica con una clave guardada en Vault (nadie la tiene que copiar a mano).
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'cron_limpieza', 'Clave de la tarea diaria de limpieza')
where not exists (select 1 from vault.secrets where name = 'cron_limpieza');

create or replace function public.cron_secreto_ok(s text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'cron_limpieza' and decrypted_secret = s)
$$;
revoke all on function public.cron_secreto_ok(text) from public, anon, authenticated;
grant execute on function public.cron_secreto_ok(text) to service_role;
