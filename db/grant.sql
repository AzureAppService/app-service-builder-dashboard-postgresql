\set ON_ERROR_STOP on

BEGIN;

SELECT * FROM pgaadauth_create_principal_with_oid(:'runtime_role', :'runtime_object_id', 'service', false, false);
SELECT format('REVOKE CONNECT ON DATABASE %I FROM PUBLIC', :'database') \gexec
SELECT format('GRANT CONNECT ON DATABASE %I TO %I', :'database', :'runtime_role') \gexec

COMMIT;
