import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import Modal from '../components/Modal';
import { formatDateTime, formatMoney, parseJsonArray } from '../utils';

export default function CustomerHistoryPage({ history }) {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return history;
    return history.filter(
      (h) =>
        String(h.Guest_Id || '').includes(q) ||
        String(h.Booking_Id || '').includes(q) ||
        String(h.Guest_Name || '').toLowerCase().includes(q) ||
        String(h.ContactNo || '').toLowerCase().includes(q) ||
        String(h.Address || '').toLowerCase().includes(q)
    );
  }, [history, search]);

  const expenses = selected ? parseJsonArray(selected.Expense_Details) : [];
  const payments = selected ? parseJsonArray(selected.Payment_Details) : [];

  return (
    <>
      <header className="page-header">
        <h1 className="page-title">Customer History</h1>
        <div className="search-wrap">
          <Search size={14} />
          <input
            type="search"
            className="input"
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </header>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Guest ID</th>
              <th>Booking ID</th>
              <th>Guest Name</th>
              <th>Contact No</th>
              <th>Address</th>
              <th>Check-In</th>
              <th>Check-Out</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan="7" className="empty-cell">
                  No checkout history.
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr
                  key={row.History_Id || row.Booking_Id}
                  className="clickable"
                  onClick={() => setSelected(row)}
                >
                  <td className="text-muted">#{row.Guest_Id}</td>
                  <td className="text-muted">#{row.Booking_Id}</td>
                  <td className="font-medium">{row.Guest_Name}</td>
                  <td>{row.ContactNo || '—'}</td>
                  <td>{row.Address || '—'}</td>
                  <td className="text-muted">{formatDateTime(row.CheckIn_Date)}</td>
                  <td className="text-muted">{formatDateTime(row.CheckOut_Date)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <Modal
          title={selected.Guest_Name}
          wide
          onClose={() => setSelected(null)}
          footer={
            <button type="button" className="btn" onClick={() => setSelected(null)}>
              Close
            </button>
          }
        >
          <div className="kv-grid">
            <div>
              <div className="kv-label">Name</div>
              <div className="kv-value">{selected.Guest_Name}</div>
            </div>
            <div>
              <div className="kv-label">Guest ID</div>
              <div className="kv-value">#{selected.Guest_Id}</div>
            </div>
            <div>
              <div className="kv-label">Contact No</div>
              <div className="kv-value">{selected.ContactNo || '—'}</div>
            </div>
            <div>
              <div className="kv-label">Address</div>
              <div className="kv-value">{selected.Address || '—'}</div>
            </div>
            <div>
              <div className="kv-label">ID</div>
              <div className="kv-value">
                {selected.Identity_NO
                  ? `${selected.IdType ? `${selected.IdType}: ` : ''}${selected.Identity_NO}`
                  : '—'}
              </div>
            </div>
            <div>
              <div className="kv-label">Check-In</div>
              <div className="kv-value">{formatDateTime(selected.CheckIn_Date)}</div>
            </div>
            <div>
              <div className="kv-label">Check-Out</div>
              <div className="kv-value">{formatDateTime(selected.CheckOut_Date)}</div>
            </div>
          </div>

          <div>
            <h4 className="sub-heading" style={{ marginBottom: 6 }}>Expenses</h4>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Type</th>
                    <th className="text-right">Qty</th>
                    <th className="text-right">Unit Price</th>
                    <th className="text-right">Sub Total</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="empty-cell">No expenses.</td>
                    </tr>
                  ) : (
                    expenses.map((exp, i) => (
                      <tr key={exp.Expenses_Id || i}>
                        <td>{exp.ExpensesType}</td>
                        <td className="text-right">{exp.Quantity}</td>
                        <td className="text-right">{formatMoney(exp.Unit_price ?? exp.Unit_Price)}</td>
                        <td className="text-right font-medium">{formatMoney(exp.Sub_total ?? exp.sub_total)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h4 className="sub-heading" style={{ marginBottom: 6 }}>Payments</h4>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Payment Method</th>
                    <th className="text-right">Payment Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.length === 0 ? (
                    <tr>
                      <td colSpan="2" className="empty-cell">No payments.</td>
                    </tr>
                  ) : (
                    payments.map((pay, i) => (
                      <tr key={pay.Payment_Id || i}>
                        <td>{pay.PaymentMethod ?? pay.Paymentmethod}</td>
                        <td className="text-right font-medium">{formatMoney(pay.Amount)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
