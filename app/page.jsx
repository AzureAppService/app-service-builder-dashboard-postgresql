import Dashboard from './dashboard';
import { loadDashboard } from '../lib/source.mjs';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const data = await loadDashboard();
  return <Dashboard {...data} />;
}
