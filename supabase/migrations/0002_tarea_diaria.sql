-- Se aplica después de desplegar la función "limpieza" y guardar CRON_SECRET en sus secretos.
-- Reemplazar <CRON_SECRET> por el mismo valor antes de aplicar.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('limpieza-diaria', '15 6 * * *',  -- 03:15 hora argentina
  $$ select net.http_post(
       url := 'https://<PROYECTO>.supabase.co/functions/v1/limpieza',
       headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', '<CRON_SECRET>'),
       body := '{}'::jsonb, timeout_milliseconds := 60000) $$);
