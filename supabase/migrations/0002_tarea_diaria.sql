-- Programa la limpieza diaria. Se aplica el día del cambio, después de decidir qué hacer con los pedidos
-- viejos en "listo" (la primera corrida marca como vencidos los que tienen más de 30 días).
-- Requiere 0003 (clave en Vault) y la función "limpieza" publicada. Reemplazar <PROYECTO> por la ref del proyecto.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('limpieza-diaria', '15 6 * * *',  -- 03:15 hora argentina
  $$ select net.http_post(
       url := 'https://<PROYECTO>.supabase.co/functions/v1/limpieza',
       headers := jsonb_build_object('Content-Type', 'application/json',
         'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_limpieza')),
       body := '{}'::jsonb, timeout_milliseconds := 60000) $$);
