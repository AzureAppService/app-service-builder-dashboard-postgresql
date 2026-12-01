# Northstar — PostgreSQL commerce dashboard starter

A Next.js dashboard for [Azure App Service Builder](https://builder.appservice.azure.com/docs/). It reports paid revenue and order metrics, has two charts, and provides a filterable, paginated order table. Deploy it first, then connect a dedicated Azure Database for PostgreSQL Flexible Server and seed fictional orders. The app starts before the database is configured and shows a setup message instead of dummy data.

[Open the hosted demo](https://northstar-dashboard-pg-js-09e7a95d.app.westus2.builderapps.dev).

## Run locally

Install Git and Node.js 24 (including npm), then clone the starter or your own fork:

```sh
git clone https://github.com/AzureAppService/app-service-builder-dashboard-postgresql.git
cd app-service-builder-dashboard-postgresql
npm ci
npm run dev
```

Open `http://localhost:3000`. With no database settings, the app shows **Database isn’t configured**. Stop the dev server before checking the production build on the same port:

```sh
npm run lint
npm test
npm run build
npm start
```

## Deploy to App Service Builder

Use an Azure subscription with permission to create and deploy Builder apps in a [supported region](https://builder.appservice.azure.com/docs/resources/regions/) with Node.js 24 (for example, West US 2). Builder is a development/test preview.

1. Fork the starter and push any changes to your fork. In the [Builder Portal](https://builder.appservice.azure.com/), select **Create > Let Builder handle it**, authorize the Builder GitHub App for the fork, and select the fork and branch. Use the repository root as the source root.
2. Select your test subscription, resource group and region, then **Create and deploy** without adding database settings. Once **Versions** shows success, open the runtime URL from **Overview** and see **Database isn’t configured**. `/health` checks that the web process is running, not that it can read PostgreSQL.

If your directory defaults to requiring [visitor sign-in](https://builder.appservice.azure.com/docs/guides/authentication/), set Authentication to **Off** only when you intend to share the fictional data publicly and your organization allows it.

To deploy local files instead, follow the [Builder CLI ZIP-source walkthrough](https://builder.appservice.azure.com/docs/guides/deploy-zip-source/). Put `builder.yaml` at the ZIP root and pass the same file separately, byte for byte: `builder app deploy ... --source-archive ./dashboard-postgresql.zip --manifest ./builder.yaml`. Alternatively, pass the prepared source directory with `--source .` instead of uploading an archive.

## Connect after deployment

### 1. Assign an app identity and provision PostgreSQL

1. In Builder, open **Identity**, turn **System assigned** on, then **Save and deploy**. Wait for the assignment and deployment to finish; copy the **principal (object) ID**, not a client ID. This is the workload identity for database calls, separate from visitor sign-in.
2. In the [Azure portal](https://portal.azure.com/), create **Azure Database for PostgreSQL flexible server** in a dedicated test resource group. Use a unique server name, PostgreSQL 16, and the same region as the Builder app. For this sample, use **Burstable** `Standard_B1ms` with 32 GiB storage if available. On **Authentication**, select [Microsoft Entra authentication only](https://learn.microsoft.com/azure/postgresql/security/security-entra-configure) and add your Entra user as administrator. Do not make the Builder app an administrator. Review [costs](https://builder.appservice.azure.com/docs/resources/cost/) before creating the server; PostgreSQL is billed separately from Builder.
3. On the server’s **Networking** page use the public endpoint with selected firewall rules for this dedicated test server. Add only your admin workstation’s current outbound IPv4 as a single-address rule for setup. Builder preview does not have stable outbound IPs or a route to private endpoints. If your organization permits it, enable **Allow public access from any Azure service within Azure to this server** (the `0.0.0.0`–`0.0.0.0` special rule). This permits Azure-origin connections across subscriptions and tenants; it is not app-scoped. Do not add an all-internet rule or relax a shared or production server's firewall. If this exception is not allowed, stop after local/app-only validation. See [Builder's PostgreSQL networking guidance](https://builder.appservice.azure.com/docs/tutorials/postgresql/#configure-network-access).

### 2. Create, seed and grant access to the sample database

From the cloned repository on your admin workstation, use Bash, Azure CLI, `psql`, and a trusted CA bundle. Sign in to the server's Entra tenant as the user you set as administrator. The scripts revoke the default `PUBLIC` connect grant on the dedicated `northstar` database and give the app role only `CONNECT` there, `USAGE` on the `northstar` schema and `SELECT` on `northstar.orders`. The role cannot write orders or administer the database.

```bash
export PGHOST='<server>.postgres.database.azure.com'
export PGUSER='<Entra administrator user principal name>'
export PGSSLMODE=verify-full
export PGSSLROOTCERT='<path to your trusted CA bundle>'
export RUNTIME_OBJECT_ID='<Builder app identity principal ID>'
(
  set -e
  az login --tenant '<server tenant ID>'
  token="$(az account get-access-token --subscription '<server subscription ID>' --resource-type oss-rdbms --query accessToken -o tsv)"
  test -n "$token"
  export PGPASSWORD="$token"
  psql -w -d postgres -v ON_ERROR_STOP=1 -c 'CREATE DATABASE northstar'
  psql -w -d northstar -f db/setup.sql
  psql -w -d postgres -v runtime_role=northstar_reader -v runtime_object_id="$RUNTIME_OBJECT_ID" -v database=northstar -f db/grant.sql
  psql -w -d northstar -v runtime_role=northstar_reader -f db/grant-read.sql
  psql -w -d northstar -Atc 'SELECT count(*) FROM northstar.orders'
)
```

The count should be `129`. `PGPASSWORD` above carries a short-lived access token only inside the `psql` subshell; do not save it or add it to Builder. If bootstrapping the same database again, skip `CREATE DATABASE` and, if the same identity is already mapped, skip `grant.sql`. The seed does not overwrite existing rows.

### 3. Add a named connection and verify the deployment

1. In Builder, open **Architecture > Add connection > PostgreSQL** and select the existing Flexible Server. In **Authentication**, select the app's **System-assigned managed identity**, not **Password**.
2. Set these three runtime mappings. Although the profile treats database and user as optional, this app requires both.

   | Connection field | Runtime variable | Value |
   | --- | --- | --- |
   | `host` | `PGHOST` | `<server>.postgres.database.azure.com` (the selected server's FQDN) |
   | `database` | `PGDATABASE` | `northstar` |
   | `user` | `PGUSER` | `northstar_reader` |

   Omit `PGPORT` and `PGSSLMODE`; the app uses port 5432 and verifies TLS itself. Do not set `AZURE_CLIENT_ID`, `ENTRA_CREDENTIAL`, `DATABASE_URL`, or any password or token in Builder. Do not duplicate the three mappings under manual **Variables**. If migrating an existing deployment, remove the old manual entries and save without deploying before saving the connection; the active version keeps its existing settings until a new version deploys.
3. Save with **Add connection**. It records settings and the selected identity; it does not create the server, open the firewall, grant access, or test the database. Deploy a new version from **Versions** using the current source and desired configuration; for a ZIP deployment, follow the [ZIP configuration-change steps](https://builder.appservice.azure.com/docs/guides/deploy-zip-source/#deploy-configuration-changes). Do not reactivate an older version; it keeps its older settings.
4. After the deployment succeeds, open `/` on the runtime URL. Confirm the **PostgreSQL** badge, **129 orders** before filtering, and populated order rows. The app reads up to 500 rows in a single query with no write operations. An **Active** connection badge or a healthy `/health` alone does not prove access. If the dashboard reports unavailable data, check the Builder runtime logs and verify the mappings, the firewall rules, and the role’s mapping to the app’s current principal ID.

For connected local development, use your own authorized Entra login, not the app role. From a shell with `PGHOST` and `PGUSER` set as above, run `PGDATABASE=northstar ENTRA_CREDENTIAL=azure-cli npm run dev`.

### Clean up your test resources

When finished, remove your workstation firewall rule. If you no longer need the sample, delete only the Builder app and the dedicated Flexible Server you created for it, or delete a resource group only if it contains nothing else you need. Deleting a Builder app does not delete its database; deleting the server removes its sample data. Leave shared resources untouched.

## Make it yours

- Rename Northstar and update the browser title in `app/dashboard.jsx` and `app/layout.jsx`. Change the colors in `app/styles.css`.
- Edit the schema and synthetic seed in `db/setup.sql`; update the query in `lib/source.mjs` and grants as needed. Keep ISO dates and integer cents. The dashboard loads up to the latest 500 orders and sends them to the browser. For private data, add visitor authentication and server-side authorization before deploying. For larger datasets, move filtering, aggregation, and pagination to PostgreSQL.
- Change KPI definitions and filter behavior in `lib/metrics.mjs`; edit the charts and table in `app/dashboard.jsx`. Revenue and average order value use only paid orders.
