export const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const wholeCurrency = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', maximumFractionDigits: 0,
});
export const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
export const dateLabel = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
});

export function availableMonths(rows) {
  return [...new Set(rows.map(({ date }) => date.slice(0, 7)))].sort();
}

export function summarize(rows, { region, channel, period }, allMonths) {
  const months = period ? allMonths.slice(-Number(period)) : allMonths;
  const totals = new Map(months.map(month => [month, 0]));
  const scoped = rows.filter(row => totals.has(row.date.slice(0, 7)) &&
    (!region || row.region === region) && (!channel || row.channel === channel));
  const channels = new Map();
  let revenue = 0;
  let paid = 0;
  for (const row of scoped) {
    if (row.status !== 'Paid') continue;
    paid++;
    revenue += row.amount;
    const month = row.date.slice(0, 7);
    totals.set(month, totals.get(month) + row.amount);
    channels.set(row.channel, (channels.get(row.channel) ?? 0) + row.amount);
  }
  return {
    scoped, revenue, paid,
    average: paid ? revenue / paid : 0,
    trend: [...totals.entries()],
    mix: [...channels.entries()].sort((a, b) => b[1] - a[1]),
  };
}
