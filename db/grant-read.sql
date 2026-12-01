\set ON_ERROR_STOP on

BEGIN;
REVOKE ALL ON SCHEMA northstar FROM PUBLIC;
GRANT USAGE ON SCHEMA northstar TO :"runtime_role";
GRANT SELECT ON northstar.orders TO :"runtime_role";
COMMIT;
