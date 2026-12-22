import React, { useMemo, useState } from 'react';
import {
  formatMoney,
  isWithinDays,
  parseJsonArray,
  PAYMENT_METHODS,
} from '../utils';

const PERIODS = [
  { id: 'daily', label: 'Daily', days: 1 },
  { id: 'weekly', label: 'Weekly', days: 7 },
  { id: 'monthly', label: 'Monthly', days: 30 },
  { id: 'yearly', label: 'Yearly', days: 365 },
];

const MONTHS = [
  { full: 'January', short: 'Jan' },
  { full: 'February', short: 'Feb' },
  { full: 'March', short: 'Mar' },
  { full: 'April', short: 'Apr' },
  { full: 'May', short: 'May' },
  { full: 'June', short: 'Jun' },
  { full: 'July', short: 'Jul' },
  { full: 'August', short: 'Aug' },
  { full: 'September', short: 'Sep' },
  { full: 'October', short: 'Oct' },
  { full: 'November', short: 'Nov' },
  { full: 'December', short: 'Dec' },
];

const CHART_COLORS = ['#143d30', '#8a4b00', '#166534', '#b91c1c', '#5b5f59'];

export default function ReportsPage({ guestHistory, guestPayments, hotelExpenses }) {
  const [period, setPeriod] = useState('monthly');
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);

  const availableYears = useMemo(() => {
    const years = new Set([currentYear]);
    const addYear = (val) => {
      if (!val) return;
      const d = new Date(val);
      if (!Number.isNaN(d.getTime())) years.add(d.getFullYear());
    };
    guestPayments.forEach((p) => addYear(p.PaymentDate));
    guestHistory.forEach((h) => addYear(h.CheckOut_Date));
    hotelExpenses.forEach((e) => addYear(e.ExpenseDate));
    return Array.from(years).sort((a, b) => b - a);
  }, [guestPayments, guestHistory, hotelExpenses, currentYear]);

  const isYearly = period === 'yearly';
  const days = PERIODS.find((p) => p.id === period)?.days || 30;
  const periodLabel = isYearly
    ? String(selectedYear)
    : PERIODS.find((p) => p.id === period)?.label || 'Monthly';

  const buildIncomeByMethod = (activePayments, historyRows) => {
    const totals = {};
    const counts = {};
    PAYMENT_METHODS.forEach((m) => {
      totals[m] = 0;
      counts[m] = 0;
    });

    const addEntry = (methodRaw, amountRaw) => {
      const amount = Number(amountRaw) || 0;
      if (amount <= 0) return;
      const method = String(methodRaw || 'Unspecified').trim() || 'Unspecified';
      totals[method] = (totals[method] || 0) + amount;
      counts[method] = (counts[method] || 0) + 1;
    };

    activePayments.forEach((p) => {
      addEntry(
        p.PaymentMethod ?? p.Paymentmethod ?? p.paymentMethod ?? p.payment_method,
        p.Amount ?? p.amount
      );
    });

    historyRows.forEach((h) => {
      const details = parseJsonArray(h.Payment_Details);
      if (details.length > 0) {
        details.forEach((p) => {
          addEntry(
            p.PaymentMethod ?? p.Paymentmethod ?? p.paymentMethod ?? p.payment_method,
            p.Amount ?? p.amount
          );
        });
      } else if (Number(h.Total_Paid) > 0) {
        addEntry('Unspecified', h.Total_Paid);
      }
    });

    const allMethods = Object.keys(totals);
    const totalAmount = allMethods.reduce((s, m) => s + totals[m], 0);
    const totalCount = allMethods.reduce((s, m) => s + counts[m], 0);

    const rows = allMethods
      .map((method) => ({
        method,
        amount: totals[method],
        count: counts[method],
        pct: totalAmount > 0 ? Math.round((totals[method] / totalAmount) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.amount - a.amount || a.method.localeCompare(b.method));

    return { rows, totalAmount, totalCount };
  };

  const stats = useMemo(() => {
    if (isYearly) {
      const inYear = (val) => {
        if (!val) return null;
        const d = new Date(val);
        if (Number.isNaN(d.getTime()) || d.getFullYear() !== selectedYear) return null;
        return d.getMonth();
      };

      const monthlyRows = MONTHS.map((m, idx) => ({
        monthIndex: idx,
        label: m.short,
        fullName: m.full,
        rev: 0,
        exp: 0,
        net: 0,
      }));

      const activeInYear = [];
      guestPayments.forEach((p) => {
        const m = inYear(p.PaymentDate);
        if (m !== null) {
          monthlyRows[m].rev += Number(p.Amount) || 0;
          activeInYear.push(p);
        }
      });

      const historyInYear = [];
      guestHistory.forEach((h) => {
        const m = inYear(h.CheckOut_Date);
        if (m !== null) {
          monthlyRows[m].rev += Number(h.Total_Paid) || 0;
          historyInYear.push(h);
        }
      });

      const expRows = [];
      hotelExpenses.forEach((e) => {
        const m = inYear(e.ExpenseDate);
        if (m !== null) {
          monthlyRows[m].exp += Number(e.cost) || 0;
          expRows.push(e);
        }
      });

      monthlyRows.forEach((row) => {
        row.net = row.rev - row.exp;
      });

      const revenue = monthlyRows.reduce((s, r) => s + r.rev, 0);
      const expenses = monthlyRows.reduce((s, r) => s + r.exp, 0);

      const byType = {};
      expRows.forEach((e) => {
        const k = e.ExpensesType || 'Other';
        byType[k] = (byType[k] || 0) + (Number(e.cost) || 0);
      });

      const expBreakdown = Object.entries(byType)
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value);

      return {
        revenue,
        expenses,
        net: revenue - expenses,
        expRows,
        expBreakdown,
        incomeByMethod: buildIncomeByMethod(activeInYear, historyInYear),
        buckets: monthlyRows,
        monthlyRows,
      };
    }

    const activePayments = guestPayments.filter((p) => isWithinDays(p.PaymentDate, days));
    const historyRows = guestHistory.filter((h) => isWithinDays(h.CheckOut_Date, days));

    const revActive = activePayments.reduce((s, p) => s + (Number(p.Amount) || 0), 0);
    const revHistory = historyRows.reduce((s, h) => s + (Number(h.Total_Paid) || 0), 0);

    const revenue = revActive + revHistory;

    const expRows = hotelExpenses.filter((e) => isWithinDays(e.ExpenseDate, days));
    const expenses = expRows.reduce((s, e) => s + (Number(e.cost) || 0), 0);

    const byType = {};
    expRows.forEach((e) => {
      const k = e.ExpensesType || 'Other';
      byType[k] = (byType[k] || 0) + (Number(e.cost) || 0);
    });

    const expBreakdown = Object.entries(byType)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    // Build 4 buckets for bar chart
    const buckets = [];
    const step = days === 1 ? 1 : days === 7 ? 2 : 7;
    const bucketCount = 4;
    const now = new Date();
    for (let i = bucketCount - 1; i >= 0; i -= 1) {
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i * step, 23, 59, 59, 999);
      const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - step + 1, 0, 0, 0, 0);
      const rev =
        guestPayments
          .filter((p) => {
            const d = new Date(p.PaymentDate);
            return d >= start && d <= end;
          })
          .reduce((s, p) => s + (Number(p.Amount) || 0), 0) +
        guestHistory
          .filter((h) => {
            const d = new Date(h.CheckOut_Date);
            return d >= start && d <= end;
          })
          .reduce((s, h) => s + (Number(h.Total_Paid) || 0), 0);
      const exp = hotelExpenses
        .filter((e) => {
          const d = new Date(e.ExpenseDate);
          return d >= start && d <= end;
        })
        .reduce((s, e) => s + (Number(e.cost) || 0), 0);

      buckets.push({
        label: days === 1 ? `D-${i}` : days === 7 ? `P${bucketCount - i}` : `W${bucketCount - i}`,
        rev,
        exp,
      });
    }

    return {
      revenue,
      expenses,
      net: revenue - expenses,
      expRows,
      expBreakdown,
      incomeByMethod: buildIncomeByMethod(activePayments, historyRows),
      buckets,
      monthlyRows: [],
    };
  }, [guestHistory, guestPayments, hotelExpenses, days, isYearly, selectedYear]);

  const pieSlices = useMemo(() => {
    const items = stats.expBreakdown.length > 0
      ? stats.expBreakdown.slice(0, 5)
      : [{ name: 'No expenses', value: 0 }];
    const total = items.reduce((s, i) => s + i.value, 0);
    const circumference = 2 * Math.PI * 72;
    let offset = 0;
    return {
      total,
      circumference,
      slices: items.map((item, idx) => {
        const ratio = total > 0 ? item.value / total : 0;
        const len = ratio * circumference;
        const slice = {
          ...item,
          color: CHART_COLORS[idx % CHART_COLORS.length],
          dash: `${len} ${circumference}`,
          offset: -offset,
          pct: total > 0 ? Math.round(ratio * 100) : 0,
        };
        offset += len;
        return slice;
      }),
    };
  }, [stats.expBreakdown]);

  const maxBar = Math.max(
    1,
    ...stats.buckets.flatMap((b) => [b.rev, b.exp])
  );

  return (
    <>
      <header className="page-header">
        <h1 className="page-title">Reports</h1>
        <div className="header-actions">
          {isYearly && (
            <select
              className="select"
              style={{ width: 100, padding: '5px 8px' }}
              aria-label="Select year"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          )}
          <div className="tabs" role="tablist" aria-label="Report period">
            {PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                role="tab"
                className={`tab-btn${period === p.id ? ' active' : ''}`}
                onClick={() => setPeriod(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Revenue · {periodLabel}</div>
          <div className="kpi-value">{formatMoney(stats.revenue)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Expenses · {periodLabel}</div>
          <div className="kpi-value">{formatMoney(stats.expenses)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Net Income · {periodLabel}</div>
          <div
            className="kpi-value"
            style={{ color: stats.net >= 0 ? 'var(--free)' : 'var(--booked)' }}
          >
            {formatMoney(stats.net)}
          </div>
        </div>
      </section>

      <div className="charts-grid-3">
        {/* 1. Expense Breakdown (Pie Chart) */}
        <section className="panel panel-pad">
          <div className="panel-header">
            <h2 className="panel-title">Expense Breakdown</h2>
          </div>
          <div className="donut-wrap" style={{ gap: 16 }}>
            <svg viewBox="0 0 180 180" width="140" height="140" role="img" aria-label="Expense breakdown">
              <circle cx="90" cy="90" r="72" fill="none" stroke="#eceae4" strokeWidth="24" />
              {pieSlices.total > 0 &&
                pieSlices.slices.map((s) => (
                  <circle
                    key={s.name}
                    cx="90"
                    cy="90"
                    r="72"
                    fill="none"
                    stroke={s.color}
                    strokeWidth="24"
                    strokeDasharray={s.dash}
                    strokeDashoffset={s.offset}
                    transform="rotate(-90 90 90)"
                  />
                ))}
              <text x="90" y="88" textAnchor="middle" fill="#1c1d1a" fontSize="13" fontWeight="600">
                {stats.expRows.length}
              </text>
              <text x="90" y="104" textAnchor="middle" fill="#5b5f59" fontSize="10">
                entries
              </text>
            </svg>
            <ul className="legend-list">
              {pieSlices.slices.map((s) => (
                <li key={s.name}>
                  <span className="legend-swatch" style={{ background: s.color }} />
                  <span>
                    {s.name} · {s.pct}%
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 2. Income by Payment Method */}
        <section className="panel panel-pad">
          <div className="panel-header">
            <h2 className="panel-title">Payment Methods</h2>
            <span className="text-muted" style={{ fontSize: 12 }}>
              {stats.incomeByMethod.totalCount} txns
            </span>
          </div>
          <div className="method-list">
            {stats.incomeByMethod.rows.map((row) => (
              <div key={row.method} className="method-row">
                <div className="method-row-top">
                  <span className="font-medium">{row.method}</span>
                  <span>
                    <strong>{formatMoney(row.amount)}</strong>{' '}
                    <span className="text-muted" style={{ fontSize: 11 }}>
                      ({row.pct.toFixed(1)}%)
                    </span>
                  </span>
                </div>
                <div className="method-bar-track">
                  <div className="method-bar-fill" style={{ width: `${row.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
          <div className="method-total">
            <span>Total</span>
            <span>{formatMoney(stats.incomeByMethod.totalAmount)}</span>
          </div>
        </section>

        {/* 3. Revenue vs Expenses */}
        <section className="panel panel-pad">
          <div className="panel-header">
            <h2 className="panel-title">
              {isYearly ? `Monthly Trend (${selectedYear})` : 'Revenue vs Expenses'}
            </h2>
            <div className="row-inline" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              <span className="row-inline" style={{ gap: 4 }}>
                <span className="legend-swatch" style={{ background: '#143d30' }} /> Rev
              </span>
              <span className="row-inline" style={{ gap: 4 }}>
                <span className="legend-swatch" style={{ background: '#8a4b00' }} /> Exp
              </span>
            </div>
          </div>
          {isYearly ? (
            <svg viewBox="0 0 460 180" style={{ width: '100%', height: 170 }} role="img" aria-label="Monthly revenue versus expenses">
              <line x1="16" y1="150" x2="448" y2="150" stroke="#c2beb4" strokeWidth="1" />
              <line x1="16" y1="90" x2="448" y2="90" stroke="#eceae4" strokeWidth="1" />
              <line x1="16" y1="30" x2="448" y2="30" stroke="#eceae4" strokeWidth="1" />
              {stats.buckets.map((b, i) => {
                const xBase = 22 + i * 35.5;
                const revH = Math.round((b.rev / maxBar) * 116);
                const expH = Math.round((b.exp / maxBar) * 116);
                return (
                  <g key={b.label}>
                    <rect x={xBase} y={150 - revH} width="11" height={revH} rx="2" fill="#143d30" />
                    <rect x={xBase + 12} y={150 - expH} width="11" height={expH} rx="2" fill="#8a4b00" />
                    <text x={xBase + 11.5} y="168" textAnchor="middle" fill="#5b5f59" fontSize="10">
                      {b.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          ) : (
            <svg viewBox="0 0 380 180" style={{ width: '100%', height: 170 }} role="img" aria-label="Revenue versus expenses">
              <line x1="28" y1="150" x2="364" y2="150" stroke="#c2beb4" strokeWidth="1" />
              <line x1="28" y1="90" x2="364" y2="90" stroke="#eceae4" strokeWidth="1" />
              <line x1="28" y1="30" x2="364" y2="30" stroke="#eceae4" strokeWidth="1" />
              {stats.buckets.map((b, i) => {
                const xBase = 56 + i * 80;
                const revH = Math.round((b.rev / maxBar) * 116);
                const expH = Math.round((b.exp / maxBar) * 116);
                return (
                  <g key={b.label}>
                    <rect x={xBase} y={150 - revH} width="24" height={revH} rx="3" fill="#143d30" />
                    <rect x={xBase + 28} y={150 - expH} width="24" height={expH} rx="3" fill="#8a4b00" />
                    <text x={xBase + 26} y="168" textAnchor="middle" fill="#5b5f59" fontSize="11">
                      {b.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </section>
      </div>

      {isYearly && (
        <section className="panel">
          <div className="panel-pad" style={{ paddingBottom: 10 }}>
            <h2 className="panel-title">Month-Wise Report ({selectedYear})</h2>
          </div>
          <div className="table-wrap" style={{ border: 'none', borderTop: '1px solid var(--border)', borderRadius: 0 }}>
            <table>
              <thead>
                <tr>
                  <th>Month</th>
                  <th className="text-right">Revenue</th>
                  <th className="text-right">Expenses</th>
                  <th className="text-right">Net Income</th>
                </tr>
              </thead>
              <tbody>
                {stats.monthlyRows.map((row) => (
                  <tr key={row.fullName}>
                    <td className="font-medium">{row.fullName}</td>
                    <td className="text-right">{formatMoney(row.rev)}</td>
                    <td className="text-right">{formatMoney(row.exp)}</td>
                    <td
                      className="text-right font-semibold"
                      style={{ color: row.net >= 0 ? 'var(--free)' : 'var(--booked)' }}
                    >
                      {formatMoney(row.net)}
                    </td>
                  </tr>
                ))}
                <tr style={{ background: 'var(--surface-muted)', fontWeight: 600 }}>
                  <td>Total</td>
                  <td className="text-right">{formatMoney(stats.revenue)}</td>
                  <td className="text-right">{formatMoney(stats.expenses)}</td>
                  <td
                    className="text-right"
                    style={{ color: stats.net >= 0 ? 'var(--free)' : 'var(--booked)' }}
                  >
                    {formatMoney(stats.net)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
