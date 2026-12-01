'use client';

import { useState } from 'react';
import { availableMonths, currency, dateLabel, monthLabel, summarize, wholeCurrency } from '../lib/metrics.mjs';

const pageSize = 5;
const initial = { region: '', channel: '', period: '' };
const colors = ['#5948dd', '#8e81ee', '#c4bcf8'];
const month = (value) => monthLabel.format(new Date(`${value}-01T00:00:00Z`));
const amount = (cents) => currency.format(cents / 100);

function Trend({ series }) {
  const max = Math.max(100000, Math.ceil(Math.max(...series.map(([, v]) => v)) / 250000) * 250000);
  const plot = series.map(([, v], i) => [series.length === 1 ? 50 : i * 100 / (series.length - 1), 100 - 100 * v / max]);
  const points = plot.map(point => point.join(',')).join(' ');
  const ticks = [1, .75, .5, .25, 0];
  return <figure className="trend" aria-label="Monthly paid revenue">
    <div className="axis" aria-hidden="true">{ticks.map(tick => <span key={tick}>{wholeCurrency.format(max * tick / 100)}</span>)}</div>
    <div className="plot">
      <div className="plot-lines" aria-hidden="true">{ticks.map(t => <span key={t} />)}</div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img"
        aria-label={series.map(([m, v]) => `${month(m)} ${amount(v)}`).join(', ')}>
        <defs><linearGradient id="trend-fill" x2="0%" y2="100%"><stop stopColor="#ded9ff" /><stop offset="100%" stopColor="#f8f6ff" /></linearGradient></defs>
        {plot.length > 1 && <polygon points={`0,100 ${points} 100,100`} fill="url(#trend-fill)" />}
        <polyline points={points} fill="none" stroke="#5948dd" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>
      {plot.map(([x, y], i) => <span className="point" key={series[i][0]} style={{ left: `${x}%`, top: `${y}%` }} title={`${month(series[i][0])}: ${amount(series[i][1])}`} />)}
      <div className="months" aria-hidden="true">{series.map(([m]) => <span key={m}>{month(m)}</span>)}</div>
    </div>
  </figure>;
}

function Mix({ series, total }) {
  return series.length ? <div className="mix">
    {series.map(([label, value], i) => {
      const percent = Math.round(value / total * 100);
      return <div key={label} className="mix-row">
        <div><strong>{label}</strong><span>{wholeCurrency.format(value / 100)} <small>· {percent}%</small></span></div>
        <div className="track" aria-hidden="true"><span style={{ width: `${percent}%`, background: colors[i % colors.length] }} /></div>
      </div>;
    })}
  </div> : <p className="empty-chart">No paid revenue in this view.</p>;
}

export default function Dashboard({ rows, state }) {
  const [filters, setFilters] = useState(initial);
  const [page, setPage] = useState(0);
  const months = availableMonths(rows);
  const { scoped, revenue, paid, average, trend, mix } = summarize(rows, filters, months);
  const unavailable = state === 'unconfigured' || state === 'unavailable';
  const first = page * pageSize;
  const last = Math.min(first + pageSize, scoped.length);
  const range = months.length ? `${month(months[0])} – ${month(months.at(-1))} ${months.at(-1).slice(0, 4)}` : '';
  const filtersChanged = Object.values(filters).some(Boolean);
  const controls = [
    ['period', 'Period', 'All time', months.length > 3 ? [['3', 'Latest 3 months'], ['1', 'Latest month']] : months.length > 1 ? [['1', 'Latest month']] : []],
    ['region', 'Region', 'All regions', [...new Set(rows.map(r => r.region))].sort().map(v => [v, v])],
    ['channel', 'Channel', 'All channels', [...new Set(rows.map(r => r.channel))].sort().map(v => [v, v])],
  ];
  const kpis = [
    ['Paid revenue', amount(revenue), 'From paid orders only', '$'],
    ['Total orders', scoped.length.toLocaleString('en-US'), 'All order statuses', '#'],
    ['Average order value', amount(average), 'Per paid order', '↗'],
    ['Paid orders', paid.toLocaleString('en-US'), 'Orders marked paid', '✓'],
  ];

  function change(key, value) {
    setPage(0);
    setFilters(current => ({ ...current, [key]: value }));
  }

  return <>
    <header className="brandbar">
      <div className="wrap brand-inner">
        <div className="brand"><span className="mark" aria-hidden="true">✦</span> Northstar</div>
        <span className="brand-section">Commerce analytics</span>
        <span className="source"><span aria-hidden="true" />{state === 'demo' ? 'Demo data' : state === 'connected' ? 'PostgreSQL' : 'PostgreSQL setup'}</span>
      </div>
    </header>
    <main className="wrap">
      <section className="intro" aria-labelledby="page-title">
        <div>
          <p className="eyebrow">INSIGHTS / OVERVIEW</p>
          <h1 id="page-title">Commerce overview</h1>
          <p>Track sales, compare channels, and explore recent orders in one place.</p>
        </div>
        {range && <div className="date-range">{range}</div>}
      </section>
      {unavailable ? <section className="panel setup" aria-labelledby="setup-title">
        <span className="kpi-icon" aria-hidden="true">↗</span>
        <h2 id="setup-title">{state === 'unconfigured' ? 'Database isn’t configured' : 'Dashboard data is unavailable'}</h2>
        <p>{state === 'unconfigured'
          ? 'The app is running. Connect Azure Database for PostgreSQL and redeploy to populate this dashboard.'
          : 'The app could not read PostgreSQL. Check the Builder runtime logs and verify the database settings, network access, and identity grants.'}</p>
        <p className="muted">See “Connect after deployment” in the starter README.</p>
      </section> : <>
        <section className="filters" aria-label="Dashboard filters">
          {controls.map(([key, label, all, options]) => <div className="filter-control" key={key}>
            <label htmlFor={`filter-${key}`}>{label}</label>
            <select id={`filter-${key}`} value={filters[key]} onChange={event => change(key, event.target.value)}>
              <option value="">{all}</option>
              {options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </div>)}
          <button className="reset" disabled={!filtersChanged} onClick={() => { setFilters(initial); setPage(0); }}>Reset filters</button>
        </section>
        <section className="kpis" aria-label="Key metrics">
          {kpis.map(([label, value, note, icon]) => <article className="panel kpi" key={label}>
            <span className="kpi-icon" aria-hidden="true">{icon}</span>
            <h2>{label}</h2><strong>{value}</strong><p>{note}</p>
          </article>)}
        </section>
        <div className="charts">
          <section className="panel chart" aria-labelledby="trend-title">
            <h2 id="trend-title">Revenue over time</h2><p>Monthly paid order totals</p>
            {trend.length ? <Trend series={trend} /> : <p className="empty-chart">No orders yet.</p>}
          </section>
          <section className="panel chart" aria-labelledby="mix-title">
            <h2 id="mix-title">Revenue by channel</h2><p>Share of paid revenue</p>
            <Mix series={mix} total={revenue} />
          </section>
        </div>
        <section className="panel orders" aria-labelledby="orders-title">
          <div className="orders-title"><div><h2 id="orders-title">Recent orders</h2><p>Explore transactions in your current view.</p></div>
            <span className="count" aria-live="polite">{scoped.length} orders</span></div>
          {scoped.length ? <>
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Recent orders table">
              <table>
                <thead><tr>{['Order', 'Account', 'Date', 'Region', 'Channel', 'Status', 'Amount'].map(v => <th key={v} scope="col">{v}</th>)}</tr></thead>
                <tbody>{scoped.slice(first, last).map(row => <tr key={row.id}>
                  <th scope="row">{row.id}</th><td>{row.account}</td><td>{dateLabel.format(new Date(row.date))}</td>
                  <td>{row.region}</td><td>{row.channel}</td><td><span className={`status ${row.status.toLowerCase()}`}>{row.status}</span></td><td>{amount(row.amount)}</td>
                </tr>)}</tbody>
              </table>
            </div>
            <div className="pagination"><span aria-live="polite">{first + 1}–{last} of {scoped.length}</span>
              <button onClick={() => setPage(page - 1)} disabled={!page}>Previous</button>
              <button onClick={() => setPage(page + 1)} disabled={last === scoped.length}>Next</button>
            </div>
          </> : <p className="empty-orders">{filtersChanged ? 'No orders match your filters.' : 'No orders yet.'}</p>}
        </section>
      </>}
      <footer>Northstar <span>·</span> Commerce dashboard starter</footer>
    </main>
  </>;
}
