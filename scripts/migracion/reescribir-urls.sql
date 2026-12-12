-- Reemplaza el host del proyecto viejo por el del nuevo en todas las columnas de
-- texto y JSON de "public" (imágenes de productos, portada de la web, etc.).
-- Uso: psql -v old_host=xxxx.supabase.co -v new_host=yyyy.supabase.co -f reescribir-urls.sql
SELECT set_config('migracion.old_host', :'old_host', false), set_config('migracion.new_host', :'new_host', false);

CREATE TEMP TABLE _urls (columna text, filas bigint);

DO $$
DECLARE
  r record;
  n bigint;
  old_h text := current_setting('migracion.old_host');
  new_h text := current_setting('migracion.new_host');
BEGIN
  IF old_h = '' OR new_h = '' OR old_h = new_h THEN
    RAISE EXCEPTION 'Hosts inválidos: "%" -> "%"', old_h, new_h;
  END IF;
  FOR r IN
    SELECT table_name, column_name, data_type FROM information_schema.columns
    WHERE table_schema = 'public' AND data_type IN ('text', 'character varying', 'json', 'jsonb')
  LOOP
    IF r.data_type IN ('json', 'jsonb') THEN
      EXECUTE format('UPDATE public.%I SET %I = replace(%I::text, $1, $2)::%s WHERE %I::text LIKE ''%%'' || $1 || ''%%''',
                     r.table_name, r.column_name, r.column_name, r.data_type, r.column_name) USING old_h, new_h;
    ELSE
      EXECUTE format('UPDATE public.%I SET %I = replace(%I, $1, $2) WHERE %I LIKE ''%%'' || $1 || ''%%''',
                     r.table_name, r.column_name, r.column_name, r.column_name) USING old_h, new_h;
    END IF;
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n > 0 THEN INSERT INTO _urls VALUES (r.table_name || '.' || r.column_name, n); END IF;
  END LOOP;
END $$;

SELECT columna, filas FROM _urls ORDER BY columna;
