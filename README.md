# Northstar — PostgreSQL commerce dashboard starter

A Next.js dashboard for [Azure App Service Builder](https://builder.appservice.azure.com/docs/). It reports paid revenue and order metrics, has two charts, and provides a filterable, paginated order table. Deploy it first, then connect a dedicated Azure Database for PostgreSQL Flexible Server and seed fictional orders. The app starts before the database is configured and shows a setup message instead of dummy data.

[Open the hosted demo](https://northstar-dashboard-pg-js-09e7a95d.app.westus2.builderapps.dev).

## Run locally

With Node.js 24:

```sh
npm ci
npm run dev
```

Open `http://localhost:3000`. To check your changes, run `npm run lint`, `npm test`, and `npm run build`. `npm start` starts the packaged production app.

## Deploy to App Service Builder

Use the [Builder ZIP-source guide](https://builder.appservice.azure.com/docs/guides/deploy-zip-source/) or connect a repository containing this starter. Keep `builder.yaml` at the source root. The manifest builds the standalone Next.js server and checks `/health` on port 8080. `/health` is a liveness check only; open `/` to verify the database connection.

If your directory defaults to requiring [visitor sign-in](https://builder.appservice.azure.com/docs/guides/authentication/), set Authentication to **Off** only when you intend to share the fictional data publicly and your organization allows it.

## Connect after deployment

1. Enable the app's [system-assigned managed identity](https://builder.appservice.azure.com/docs/guides/managed-identity/) and record its **principal ID** (not a client ID). This authenticates the server to PostgreSQL; it does not sign in visitors. No visitor sign-in is required for the synthetic, read-only dataset.
2. Create a dedicated Azure Database for PostgreSQL Flexible Server with [Microsoft Entra-only authentication](https://learn.microsoft.com/azure/postgresql/security/security-entra-configure) and an Entra administrator separate from the app. Use a trusted network path from your admin workstation and follow the [Builder networking guidance](https://builder.appservice.azure.com/docs/tutorials/postgresql/#configure-network-access) for runtime access. Builder preview lacks stable outbound IPs and private networking. The optional **Allow Azure services** firewall exception permits Azure-origin traffic across subscriptions and tenants; enable it only on a dedicated test server if your policy allows it. Do not open the server to the internet.
3. From your admin workstation (Bash, Azure CLI, `psql`, and a trusted CA bundle required), create the dedicated database as the Entra administrator, initialize it, and grant the app identity access. This revokes the default `PUBLIC` connect grant on `northstar`; use it only on your dedicated database. If you rerun the procedure, skip `CREATE DATABASE` and `grant.sql` once the database and principal exist. The seed script does not overwrite existing rows.

   ```sh
   export PGHOST='<server>.postgres.database.azure.com'
   export PGUSER='<Entra administrator sign-in or group name>'
   export PGSSLMODE=verify-full
   export PGSSLROOTCERT='<path to your trusted CA bundle>'
   export RUNTIME_OBJECT_ID='<Builder app identity principal ID>'
   (
     export PGPASSWORD="$(az account get-access-token --resource-type oss-rdbms --query accessToken -o tsv)"
     test -n "$PGPASSWORD" &&
       psql -d postgres -v ON_ERROR_STOP=1 -c 'CREATE DATABASE northstar' &&
       psql -d northstar -f db/setup.sql &&
       psql -d postgres -v runtime_role=northstar_reader -v runtime_object_id="$RUNTIME_OBJECT_ID" -v database=northstar -f db/grant.sql &&
       psql -d northstar -v runtime_role=northstar_reader -f db/grant-read.sql
   )
   ```

4. In Builder Variables set `PGHOST` to the Flexible Server FQDN, `PGDATABASE` to `northstar`, and `PGUSER` to `northstar_reader`. Save and deploy a new version. Omit `AZURE_CLIENT_ID` for a system-assigned identity, and do not provide a password, token, or `DATABASE_URL`. Open `/` and confirm `PostgreSQL` and populated orders. For authorized local development, set `ENTRA_CREDENTIAL=azure-cli` and set `PGUSER` to your own authorized Entra login.

## Make it yours

- Rename Northstar and update the browser title in `app/dashboard.jsx` and `app/layout.jsx`. Change the colors in `app/styles.css`.
- Edit the schema and synthetic seed in `db/setup.sql`; update the query in `lib/source.mjs` and grants as needed. Keep ISO dates and integer cents. The dashboard loads up to the latest 500 orders and sends them to the browser. For private data, add visitor authentication and server-side authorization before deploying. For larger datasets, move filtering, aggregation, and pagination to PostgreSQL.
- Change KPI definitions and filter behavior in `lib/metrics.mjs`; edit the charts and table in `app/dashboard.jsx`. Revenue and average order value use only paid orders.
