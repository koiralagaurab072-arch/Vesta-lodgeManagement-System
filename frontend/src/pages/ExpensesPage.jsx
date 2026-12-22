import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Search } from 'lucide-react';
import { api } from '../api';
import Modal from '../components/Modal';
import {
  EXPENSE_CATEGORIES,
  formatDateTime,
  formatMoney,
  isToday,
  toLocalDateKey,
} from '../utils';

const EMPTY_FORM = {
  ExpensesType: '',
  cost: '',
  Description: '',
};

export default function ExpensesPage({ hotelExpenses, onRefresh, notify }) {
  const [catFilter, setCatFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [todayOnly, setTodayOnly] = useState(false);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const distinctTypes = useMemo(() => {
    const set = new Set(EXPENSE_CATEGORIES);
    hotelExpenses.forEach((e) => {
      if (e.ExpensesType) set.add(e.ExpensesType);
    });
    return Array.from(set);
  }, [hotelExpenses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return hotelExpenses.filter((e) => {
      if (catFilter !== 'all' && e.ExpensesType !== catFilter) return false;
      if (todayOnly && !isToday(e.ExpenseDate)) return false;
      if (dateFilter && toLocalDateKey(e.ExpenseDate) !== dateFilter) return false;
      if (!q) return true;
      return (
        String(e.ExpensesType || '').toLowerCase().includes(q) ||
        String(e.Description || '').toLowerCase().includes(q)
      );
    });
  }, [hotelExpenses, catFilter, todayOnly, dateFilter, search]);

  const filteredTotal = useMemo(
    () => filtered.reduce((sum, e) => sum + (Number(e.cost) || 0), 0),
    [filtered]
  );

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditingId(row.HotelExpenses_Id);
    setForm({
      ExpensesType: row.ExpensesType || '',
      cost: String(row.cost ?? ''),
      Description: row.Description || '',
    });
    setError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    const payload = {
      ExpensesType: form.ExpensesType.trim(),
      cost: Number(form.cost),
      Description: form.Description.trim() || null,
    };
    if (!payload.ExpensesType || Number.isNaN(payload.cost) || payload.cost <= 0) {
      setError('Enter expense type and valid cost.');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await api.updateHotelExpense(editingId, payload);
        notify('Expense updated.', 'success');
      } else {
        await api.addHotelExpense(payload);
        notify('Expense logged.', 'success');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await api.deleteHotelExpense(deleteTarget.HotelExpenses_Id);
      setDeleteTarget(null);
      notify('Expense deleted.', 'success');
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <header className="page-header">
        <h1 className="page-title">Expenses</h1>
        <button type="button" className="btn btn-primary" onClick={openAdd}>
          <Plus size={15} /> Add Log Expense
        </button>
      </header>

      <div className="filter-bar">
        <div className="chip-group">
          <button
            type="button"
            className={`chip${catFilter === 'all' && !todayOnly && !dateFilter ? ' active' : ''}`}
            onClick={() => {
              setCatFilter('all');
              setTodayOnly(false);
              setDateFilter('');
            }}
          >
            All
          </button>
          <button
            type="button"
            className={`chip${todayOnly ? ' active' : ''}`}
            onClick={() => {
              setTodayOnly((v) => !v);
              setDateFilter('');
            }}
          >
            Today
          </button>
          {EXPENSE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`chip${catFilter === cat ? ' active' : ''}`}
              onClick={() => setCatFilter(catFilter === cat ? 'all' : cat)}
            >
              {cat}
            </button>
          ))}
          <input
            type="date"
            className="input"
            style={{ width: 150, padding: '4px 8px' }}
            aria-label="Filter by date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setTodayOnly(false);
            }}
          />
        </div>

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
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Type</th>
              <th>Description</th>
              <th className="text-right">Cost</th>
              <th>Date</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan="6" className="empty-cell">
                  No expense entries.
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.HotelExpenses_Id}>
                  <td className="text-muted">#{row.HotelExpenses_Id}</td>
                  <td className="font-medium">{row.ExpensesType}</td>
                  <td className="text-muted">{row.Description || '—'}</td>
                  <td className="text-right font-semibold">{formatMoney(row.cost)}</td>
                  <td className="text-muted">{formatDateTime(row.ExpenseDate)}</td>
                  <td className="text-right">
                    <div className="row-inline" style={{ justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-icon"
                        aria-label="Edit expense"
                        onClick={() => openEdit(row)}
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon btn-danger"
                        aria-label="Delete expense"
                        onClick={() => setDeleteTarget(row)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="total-bar">
        <span className="text-muted" style={{ fontSize: 13 }}>
          Showing {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}
        </span>
        <div className="font-semibold" style={{ fontSize: 16 }}>
          Total: {formatMoney(filteredTotal)}
        </div>
      </div>

      {modalOpen && (
        <Modal
          title={editingId ? 'Update Expense' : 'Add Log Expense'}
          onClose={() => setModalOpen(false)}
          footer={
            <>
              <button type="button" className="btn" onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button
                type="submit"
                form="expense-form"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving ? 'Saving...' : editingId ? 'Update' : 'Save Expense'}
              </button>
            </>
          }
        >
          <form id="expense-form" onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {error && <div className="alert alert-error">{error}</div>}
            <div className="field">
              <label htmlFor="exp-type">Expense Type</label>
              <input
                id="exp-type"
                className="input"
                list="hotel-exp-types"
                required
                placeholder="Salaries, Utilities, Maintenance..."
                value={form.ExpensesType}
                onChange={(e) => setForm({ ...form, ExpensesType: e.target.value })}
              />
              <datalist id="hotel-exp-types">
                {distinctTypes.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>
            <div className="field">
              <label htmlFor="exp-cost">Cost (Rs)</label>
              <input
                id="exp-cost"
                type="number"
                min="1"
                step="1"
                required
                className="input"
                placeholder="0"
                value={form.cost}
                onChange={(e) => setForm({ ...form, cost: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="exp-desc">Description</label>
              <textarea
                id="exp-desc"
                rows="3"
                className="textarea"
                placeholder="Optional note..."
                value={form.Description}
                onChange={(e) => setForm({ ...form, Description: e.target.value })}
              />
            </div>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <Modal
          title="Delete Expense"
          onClose={() => setDeleteTarget(null)}
          footer={
            <>
              <button type="button" className="btn" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger-solid"
                disabled={saving}
                onClick={confirmDelete}
              >
                {saving ? 'Deleting...' : 'Delete'}
              </button>
            </>
          }
        >
          <p style={{ margin: 0 }}>
            Delete <strong>{deleteTarget.ExpensesType}</strong> ({formatMoney(deleteTarget.cost)})?
          </p>
        </Modal>
      )}
    </>
  );
}
