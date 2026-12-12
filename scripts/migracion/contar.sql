-- Filas por tabla en los esquemas que se migran (public, auth, storage).
-- Salida "esquema.tabla|filas", ordenada, para comparar la base vieja con la nueva.
SELECT t.table_schema || '.' || t.table_name AS tabla,
       (xpath('/row/n/text()', query_to_xml(
          format('SELECT count(*) AS n FROM %I.%I', t.table_schema, t.table_name), false, true, '')))[1]::text::bigint AS filas
FROM information_schema.tables t
WHERE t.table_type = 'BASE TABLE'
  AND (t.table_schema = 'public'
       OR (t.table_schema = 'auth' AND t.table_name IN ('users', 'identities'))
       OR (t.table_schema = 'storage' AND t.table_name IN ('buckets', 'objects')))
ORDER BY 1;
