import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { formatDateTime, isToday, toLocalDateKey } from '../utils';

export default function ConsumptionLogPage({ logs }) {
  const [dateFilter, setDateFilter] = useState('all'); // 'all' | 'today' | 'custom'
  const [customDate, setCustomDate] = useState('');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((row) => {
      if (dateFilter === 'today' && !isToday(row.Usage_Date)) return false;
      if (dateFilter === 'custom' && customDate && toLocalDateKey(row.Usage_Date) !== customDate) {
        return false;
      }
      if (!q) return true;
      return (
        String(row.Product_Name || '').toLowerCase().includes(q) ||
        String(row.Category_Name || '').toLowerCase().includes(q)
      );
    });
  }, [logs, dateFilter, customDate, search]);

  return (
    <>
      <header className="page-header">
        <h1 className="page-title">Consumption Log</h1>
      </header>

      <div className="filter-bar">
        <div className="chip-group">
          <button
            type="button"
            className={`chip${dateFilter === 'all' ? ' active' : ''}`}
            onClick={() => {
              setDateFilter('all');
              setCustomDate('');
            }}
          >
            All
          </button>
          <button
            type="button"
            className={`chip${dateFilter === 'today' ? ' active' : ''}`}
            onClick={() => {
              setDateFilter('today');
              setCustomDate('');
            }}
          >
            Today
          </button>
          <input
            type="date"
            className="input"
            style={{ width: 155, padding: '4px 8px' }}
            value={customDate}
            aria-label="Filter by date"
            onChange={(e) => {
              setCustomDate(e.target.value);
              setDateFilter(e.target.value ? 'custom' : 'all');
            }}
          />
        </div>

        <div className="search-wrap">
          <Search size={14} />
          <input
            type="search"
            className="input"
            placeholder="Search items..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Item</th>
              <th>Category</th>
              <th className="text-right">Qty Used</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan="5" className="empty-cell">
                  No used items found.
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.Usage_Id}>
                  <td className="text-muted">#{row.Usage_Id}</td>
                  <td className="font-medium">{row.Product_Name}</td>
                  <td>{row.Category_Name}</td>
                  <td className="text-right font-semibold">{row.Quantity_Used}</td>
                  <td className="text-muted">{formatDateTime(row.Usage_Date)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
