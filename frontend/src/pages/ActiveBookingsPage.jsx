import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  ArrowLeft,
  ArrowRight,
  Trash2,
  CreditCard,
  LogOut,
  Search,
} from 'lucide-react';
import { api } from '../api';
import Modal from '../components/Modal';
import {
  formatDateTime,
  formatMoney,
  formatShortDate,
  ID_TYPES,
  PAYMENT_METHODS,
} from '../utils';

const EMPTY_GUEST = {
  Full_Name: '',
  ContactNo: '',
  Identity_NO: '',
  IdType: 'Citizenship',
  Address: '',
};

const EMPTY_EXPENSE_ROW = () => ({
  ExpensesType: '',
  Quantity: '1',
  Unit_Price: '',
});

export default function ActiveBookingsPage({
  bookings,
  rooms,
  guests,
  onRefresh,
  notify,
  onNavigate,
}) {
  const [search, setSearch] = useState('');

  // New Booking modal state
  const [newOpen, setNewOpen] = useState(false);
  const [guestMode, setGuestMode] = useState('new'); // 'new' | 'existing'
  const [guestForm, setGuestForm] = useState(EMPTY_GUEST);
  const [selectedGuestId, setSelectedGuestId] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [bookingError, setBookingError] = useState('');
  const [savingBooking, setSavingBooking] = useState(false);

  // Selected booking flow: list -> expenses -> payment
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [view, setView] = useState('list'); // 'list' | 'expenses' | 'payment'
  const [bookingExpenses, setBookingExpenses] = useState([]);
  const [bookingPayments, setBookingPayments] = useState([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Expense entry draft rows
  const [draftExpenses, setDraftExpenses] = useState([EMPTY_EXPENSE_ROW()]);
  const [expenseError, setExpenseError] = useState('');
  const [savingExpenses, setSavingExpenses] = useState(false);

  // Payment entry draft rows
  const [draftPayments, setDraftPayments] = useState([{ Paymentmethod: 'Cash', Amount: '' }]);
  const [paymentError, setPaymentError] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [confirmCheckoutOpen, setConfirmCheckoutOpen] = useState(false);

  // Edit / Delete active booking modals
  const [editTarget, setEditTarget] = useState(null);
  const [editRoomId, setEditRoomId] = useState('');
  const [editError, setEditError] = useState('');
  const [updatingBooking, setUpdatingBooking] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingBooking, setDeletingBooking] = useState(false);

  const freeRooms = useMemo(
    () => rooms.filter((r) => String(r.Room_Status || '').toLowerCase() === 'available'),
    [rooms]
  );

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return bookings;
    return bookings.filter(
      (b) =>
        String(b.Booking_Id).includes(q) ||
        String(b.Full_Name || '').toLowerCase().includes(q) ||
        String(b.Room_NO || '').toLowerCase().includes(q) ||
        String(b.ContactNo || '').toLowerCase().includes(q)
    );
  }, [bookings, search]);

  const totalExpense = useMemo(
    () => bookingExpenses.reduce((s, e) => s + (Number(e.sub_total ?? e.Sub_total) || 0), 0),
    [bookingExpenses]
  );

  const totalPaid = useMemo(
    () => bookingPayments.reduce((s, p) => s + (Number(p.Amount) || 0), 0),
    [bookingPayments]
  );

  const remainingBalance = Math.max(0, totalExpense - totalPaid);

  const loadBookingFinancials = async (booking) => {
    const target = typeof booking === 'object' ? booking : selectedBooking;
    if (!target) return;
    setLoadingDetails(true);
    try {
      const [expRows, payRows] = await Promise.all([
        api.getGuestExpenses(target.Booking_Id),
        api.getGuestPayments(target.Booking_Id),
      ]);
      setBookingExpenses(expRows);
      setBookingPayments(payRows);

      const expSum = expRows.reduce((s, e) => s + (Number(e.sub_total ?? e.Sub_total) || 0), 0);
      const paySum = payRows.reduce((s, p) => s + (Number(p.Amount) || 0), 0);
      const rem = Math.max(0, expSum - paySum);
      setDraftPayments([{ Paymentmethod: 'Cash', Amount: rem > 0 ? String(rem) : '' }]);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoadingDetails(false);
    }
  };

  const openBookingDetails = async (booking) => {
    setSelectedBooking(booking);
    setView('expenses');
    setExpenseError('');
    setPaymentError('');
    setDraftExpenses([EMPTY_EXPENSE_ROW()]);
    await loadBookingFinancials(booking);
  };

  // Keep selectedBooking synced if parent bookings refreshed
  useEffect(() => {
    if (!selectedBooking) return;
    const latest = bookings.find((b) => b.Booking_Id === selectedBooking.Booking_Id);
    if (latest) setSelectedBooking(latest);
  }, [bookings, selectedBooking?.Booking_Id]);

  const openNewBooking = () => {
    setBookingError('');
    setGuestMode('new');
    setGuestForm(EMPTY_GUEST);
    setSelectedGuestId(guests[0]?.Guest_Id ? String(guests[0].Guest_Id) : '');
    setSelectedRoomId(freeRooms[0]?.Room_Id ? String(freeRooms[0].Room_Id) : '');
    setNewOpen(true);
  };

  const handleCreateBooking = async (e) => {
    e.preventDefault();
    setBookingError('');

    if (!selectedRoomId) {
      setBookingError('Select a free room.');
      return;
    }

    setSavingBooking(true);
    try {
      let guestId = Number(selectedGuestId);

      if (guestMode === 'new') {
        const guestRes = await api.createGuest({
          Full_Name: guestForm.Full_Name.trim(),
          ContactNo: guestForm.ContactNo.trim(),
          Identity_NO: guestForm.Identity_NO.trim() || null,
          IdType: guestForm.IdType || null,
          Address: guestForm.Address.trim(),
        });
        guestId =
          typeof guestRes?.Guest === 'object'
            ? guestRes?.Guest?.insertId
            : guestRes?.Guest;
        if (!guestId) throw new Error(guestRes?.message || 'Guest created but ID was not returned.');
        if (guestRes?.message) notify(guestRes.message, 'success');
      } else if (!guestId) {
        const msg = 'Select an existing guest.';
        setBookingError(msg);
        notify(msg, 'error');
        setSavingBooking(false);
        return;
      }

      const bookingRes = await api.createActiveBooking({
        Guest_Id: Number(guestId),
        Room_Id: Number(selectedRoomId),
      });

      setNewOpen(false);
      notify(bookingRes?.message || 'Booking created.', 'success');
      await onRefresh();
    } catch (err) {
      setBookingError(err.message);
      notify(err.message, 'error');
    } finally {
      setSavingBooking(false);
    }
  };

  const updateDraftExpense = (idx, key, value) => {
    setDraftExpenses((rows) =>
      rows.map((r, i) => (i === idx ? { ...r, [key]: value } : r))
    );
  };

  const addDraftExpenseRow = () => {
    setDraftExpenses((rows) => [...rows, EMPTY_EXPENSE_ROW()]);
  };

  const addRoomRateRow = () => {
    if (!selectedBooking) return;
    const rate = String(Math.round(Number(selectedBooking.Room_Price) || 0));
    const label = `Room ${selectedBooking.Room_NO} (${selectedBooking.Room_Type})`;
    setDraftExpenses((rows) => {
      if (rows.length === 1 && !rows[0].ExpensesType && !rows[0].Unit_Price) {
        return [{ ExpensesType: label, Quantity: '1', Unit_Price: rate }];
      }
      return [...rows, { ExpensesType: label, Quantity: '1', Unit_Price: rate }];
    });
  };

  const removeDraftExpenseRow = (idx) => {
    setDraftExpenses((rows) => (rows.length === 1 ? [EMPTY_EXPENSE_ROW()] : rows.filter((_, i) => i !== idx)));
  };

  const handleSaveExpenses = async (e) => {
    e.preventDefault();
    if (!selectedBooking) return;
    setExpenseError('');

    const payload = draftExpenses
      .filter((r) => r.ExpensesType.trim() || r.Unit_Price)
      .map((r) => ({
        ExpensesType: r.ExpensesType.trim(),
        Quantity: Number(r.Quantity),
        Unit_Price: Number(r.Unit_Price),
      }));

    setSavingExpenses(true);
    try {
      const res = await api.addGuestExpenses(selectedBooking.Booking_Id, payload);
      setDraftExpenses([EMPTY_EXPENSE_ROW()]);
      notify(res?.message || 'Expenses saved.', 'success');
      await loadBookingFinancials(selectedBooking);
      await onRefresh();
    } catch (err) {
      setExpenseError(err.message);
      notify(err.message, 'error');
    } finally {
      setSavingExpenses(false);
    }
  };

  const updateDraftPayment = (idx, key, value) => {
    setDraftPayments((rows) =>
      rows.map((r, i) => (i === idx ? { ...r, [key]: value } : r))
    );
  };

  const addDraftPaymentRow = () => {
    setDraftPayments((rows) => [...rows, { Paymentmethod: 'Cash', Amount: '' }]);
  };

  const removeDraftPaymentRow = (idx) => {
    setDraftPayments((rows) => (rows.length === 1 ? rows : rows.filter((_, i) => i !== idx)));
  };

  const draftPaymentSum = useMemo(
    () => draftPayments.reduce((s, p) => s + (Number(p.Amount) || 0), 0),
    [draftPayments]
  );

  const handleSavePayment = async (e) => {
    e.preventDefault();
    if (!selectedBooking) return;
    setPaymentError('');

    const payments = draftPayments
      .filter((p) => p.Amount !== '')
      .map((p) => ({
        Paymentmethod: p.Paymentmethod,
        Amount: Number(p.Amount),
      }));

    setSavingPayment(true);
    try {
      const res = await api.addGuestPayments(selectedBooking.Booking_Id, payments);
      notify(res?.message || 'Payment recorded.', 'success');
      await loadBookingFinancials(selectedBooking);
      await onRefresh();
    } catch (err) {
      setPaymentError(err.message);
      notify(err.message, 'error');
    } finally {
      setSavingPayment(false);
    }
  };

  const openEditBooking = (booking) => {
    setEditTarget(booking);
    setEditRoomId(booking.Room_Id ? String(booking.Room_Id) : '');
    setEditError('');
  };

  const handleUpdateBooking = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setEditError('');
    setUpdatingBooking(true);
    try {
      const res = await api.updateActiveBooking(
        editTarget.Booking_Id,
        editRoomId === '' ? '' : Number(editRoomId)
      );
      setEditTarget(null);
      notify(res?.message || 'Booking updated successfully', 'success');
      await onRefresh();
    } catch (err) {
      setEditError(err.message);
      notify(err.message, 'error');
    } finally {
      setUpdatingBooking(false);
    }
  };

  const handleDeleteBooking = async () => {
    if (!deleteTarget) return;
    setDeletingBooking(true);
    try {
      const res = await api.deleteActiveBooking(deleteTarget.Booking_Id);
      setDeleteTarget(null);
      notify(res?.message || 'Booking deleted successfully', 'success');
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setDeletingBooking(false);
    }
  };

  const handleCheckout = async () => {
    if (!selectedBooking) return;
    setCheckingOut(true);
    try {
      const res = await api.checkoutGuest(selectedBooking.Booking_Id);
      setConfirmCheckoutOpen(false);
      setSelectedBooking(null);
      setView('list');
      setBookingExpenses([]);
      setBookingPayments([]);
      notify(res?.message || 'Checkout complete. Saved to Customer History.', 'success');
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setCheckingOut(false);
    }
  };

  // ========== SUB-VIEW: GUEST EXPENSES DASHBOARD ==========
  if (view === 'expenses' && selectedBooking) {
    return (
      <>
        <header className="page-header">
          <div className="row-inline">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setView('list');
                setSelectedBooking(null);
              }}
            >
              <ArrowLeft size={14} /> Back
            </button>
            <h1 className="page-title">Guest Expenses</h1>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setPaymentError('');
              setDraftPayments([
                { Paymentmethod: 'Cash', Amount: remainingBalance > 0 ? String(remainingBalance) : '' },
              ]);
              setView('payment');
            }}
          >
            Go to Payment <ArrowRight size={15} />
          </button>
        </header>

        <section className="kv-grid">
          <div>
            <div className="kv-label">Booking ID</div>
            <div className="kv-value">#{selectedBooking.Booking_Id}</div>
          </div>
          <div>
            <div className="kv-label">Guest ID</div>
            <div className="kv-value">#{selectedBooking.Guest_Id}</div>
          </div>
          <div>
            <div className="kv-label">Guest Name</div>
            <div className="kv-value">{selectedBooking.Full_Name}</div>
          </div>
          <div>
            <div className="kv-label">Room</div>
            <div className="kv-value">
              {selectedBooking.Room_NO} · {selectedBooking.Room_Type}
            </div>
          </div>
          <div>
            <div className="kv-label">Contact</div>
            <div className="kv-value">{selectedBooking.ContactNo}</div>
          </div>
          <div>
            <div className="kv-label">Check-In</div>
            <div className="kv-value">{formatShortDate(selectedBooking.CheckInDate)}</div>
          </div>
        </section>

        <section className="panel panel-pad">
          <div className="panel-header">
            <h2 className="panel-title">Add Expenses</h2>
            <div className="row-inline">
              <button
                type="button"
                className="btn btn-sm"
                onClick={addRoomRateRow}
              >
                <Plus size={13} /> Add Room Rate ({formatMoney(selectedBooking.Room_Price)})
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={addDraftExpenseRow}
              >
                <Plus size={13} /> Add Row
              </button>
            </div>
          </div>

          <form noValidate onSubmit={handleSaveExpenses} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {expenseError && <div className="alert alert-error">{expenseError}</div>}

            {draftExpenses.map((row, idx) => {
              const sub = (Number(row.Quantity) || 0) * (Number(row.Unit_Price) || 0);
              return (
                <div key={idx} className="entry-row">
                  <div className="field">
                    <label>Expense Type</label>
                    <input
                      className="input"
                      type="text"
                      list="expense-type-suggestions"
                      placeholder="Food, Water, Room Charge..."
                      value={row.ExpensesType}
                      onChange={(e) => updateDraftExpense(idx, 'ExpensesType', e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Qty</label>
                    <input
                      className="input"
                      type="number"
                      min="1"
                      step="1"
                      value={row.Quantity}
                      onChange={(e) => updateDraftExpense(idx, 'Quantity', e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Unit Price (Rs)</label>
                    <input
                      className="input"
                      type="number"
                      min="0"
                      step="1"
                      placeholder="0"
                      value={row.Unit_Price}
                      onChange={(e) => updateDraftExpense(idx, 'Unit_Price', e.target.value)}
                    />
                  </div>
                  <div className="field" style={{ minWidth: 96 }}>
                    <label>Sub Total</label>
                    <div className="input" style={{ background: 'var(--bg)', fontWeight: 500 }}>
                      {formatMoney(sub)}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-icon"
                    aria-label="Remove row"
                    onClick={() => removeDraftExpenseRow(idx)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })}

            <datalist id="expense-type-suggestions">
              <option value="Room Charge" />
              <option value="Breakfast" />
              <option value="Lunch" />
              <option value="Dinner" />
              <option value="Mineral Water" />
              <option value="Tea / Coffee" />
              <option value="Laundry" />
              <option value="Extra Bed" />
            </datalist>

            <div className="row-inline" style={{ justifyContent: 'flex-end', marginTop: 4 }}>
              <button type="submit" className="btn btn-primary" disabled={savingExpenses}>
                {savingExpenses ? 'Saving...' : 'Save Expenses'}
              </button>
            </div>
          </form>
        </section>

        <section className="panel">
          <div className="panel-pad" style={{ paddingBottom: 10 }}>
            <h2 className="panel-title">Saved Expenses Log</h2>
          </div>
          <div className="table-wrap" style={{ border: 'none', borderTop: '1px solid var(--border)', borderRadius: 0 }}>
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Expense Type</th>
                  <th className="text-right">Qty</th>
                  <th className="text-right">Unit Price</th>
                  <th className="text-right">Sub Total</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {loadingDetails ? (
                  <tr>
                    <td colSpan="6" className="empty-cell">Loading...</td>
                  </tr>
                ) : bookingExpenses.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="empty-cell">No expenses added yet.</td>
                  </tr>
                ) : (
                  bookingExpenses.map((exp) => (
                    <tr key={exp.Expenses_Id}>
                      <td className="text-muted">#{exp.Expenses_Id}</td>
                      <td className="font-medium">{exp.ExpensesType}</td>
                      <td className="text-right">{exp.Quantity}</td>
                      <td className="text-right">{formatMoney(exp.Unit_price)}</td>
                      <td className="text-right font-semibold">{formatMoney(exp.sub_total ?? exp.Sub_total)}</td>
                      <td className="text-muted">{formatDateTime(exp.ExpenseDate)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <div className="total-bar">
          <div>
            <div className="kv-label">Total Expenses</div>
            <div className="kpi-value">{formatMoney(totalExpense)}</div>
          </div>
          <div className="row-inline">
            <button
              type="button"
              className="btn"
              onClick={() => {
                setView('list');
                setSelectedBooking(null);
              }}
            >
              Back to Active Bookings
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setPaymentError('');
                setDraftPayments([
                  { Paymentmethod: 'Cash', Amount: remainingBalance > 0 ? String(remainingBalance) : '' },
                ]);
                setView('payment');
              }}
            >
              Go to Payment <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </>
    );
  }

  // ========== SUB-VIEW: PAYMENT & CHECKOUT ==========
  if (view === 'payment' && selectedBooking) {
    const canCheckout = remainingBalance === 0;
    return (
      <>
        <header className="page-header">
          <div className="row-inline">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setView('expenses')}
            >
              <ArrowLeft size={14} /> Expenses
            </button>
            <h1 className="page-title">Payment</h1>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!canCheckout || checkingOut}
            onClick={() => setConfirmCheckoutOpen(true)}
          >
            <LogOut size={15} /> Checkout
          </button>
        </header>

        <section className="kv-grid">
          <div>
            <div className="kv-label">Guest ID</div>
            <div className="kv-value">#{selectedBooking.Guest_Id}</div>
          </div>
          <div>
            <div className="kv-label">Booking ID</div>
            <div className="kv-value">#{selectedBooking.Booking_Id}</div>
          </div>
          <div>
            <div className="kv-label">Name</div>
            <div className="kv-value">{selectedBooking.Full_Name}</div>
          </div>
          <div>
            <div className="kv-label">Contact</div>
            <div className="kv-value">{selectedBooking.ContactNo}</div>
          </div>
          <div>
            <div className="kv-label">Address</div>
            <div className="kv-value">{selectedBooking.Address || '—'}</div>
          </div>
          <div>
            <div className="kv-label">ID</div>
            <div className="kv-value">
              {selectedBooking.Identity_NO
                ? `${selectedBooking.IdType ? `${selectedBooking.IdType}: ` : ''}${selectedBooking.Identity_NO}`
                : '—'}
            </div>
          </div>
          <div>
            <div className="kv-label">Room</div>
            <div className="kv-value">{selectedBooking.Room_NO}</div>
          </div>
        </section>

        <section className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Total Expenses</div>
            <div className="kpi-value">{formatMoney(totalExpense)}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Total Paid</div>
            <div className="kpi-value">{formatMoney(totalPaid)}</div>
          </div>
          <div className={`kpi-card${remainingBalance > 0 ? ' warn' : ''}`}>
            <div className="kpi-label">Balance Due</div>
            <div className="kpi-value">{formatMoney(remainingBalance)}</div>
          </div>
        </section>

        {remainingBalance > 0 && (
          <section className="panel panel-pad">
            <div className="panel-header">
              <div className="row-inline">
                <CreditCard size={15} />
                <h2 className="panel-title">Record Payment</h2>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={addDraftPaymentRow}
              >
                <Plus size={13} /> Split Payment
              </button>
            </div>

            <form noValidate onSubmit={handleSavePayment} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {paymentError && <div className="alert alert-error">{paymentError}</div>}

              {draftPayments.map((row, idx) => (
                <div key={idx} className="pay-row">
                  <div className="field">
                    <label>Payment Method</label>
                    <select
                      className="select"
                      value={row.Paymentmethod}
                      onChange={(e) => updateDraftPayment(idx, 'Paymentmethod', e.target.value)}
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Amount (Rs)</label>
                    <input
                      className="input"
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      value={row.Amount}
                      onChange={(e) => updateDraftPayment(idx, 'Amount', e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn btn-icon"
                    disabled={draftPayments.length === 1}
                    aria-label="Remove payment row"
                    onClick={() => removeDraftPaymentRow(idx)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}

              <div className="row-inline" style={{ justifyContent: 'space-between', marginTop: 4 }}>
                <span className="text-muted" style={{ fontSize: 13 }}>
                  Entered: <strong>{formatMoney(draftPaymentSum)}</strong> / Due: <strong>{formatMoney(remainingBalance)}</strong>
                </span>
                <button type="submit" className="btn btn-primary" disabled={savingPayment}>
                  {savingPayment ? 'Saving...' : 'Submit Payment'}
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="panel">
          <div className="panel-pad" style={{ paddingBottom: 10 }}>
            <h2 className="panel-title">Payment Table</h2>
          </div>
          <div className="table-wrap" style={{ border: 'none', borderTop: '1px solid var(--border)', borderRadius: 0 }}>
            <table>
              <thead>
                <tr>
                  <th>Payment ID</th>
                  <th>Method</th>
                  <th className="text-right">Amount</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {loadingDetails ? (
                  <tr>
                    <td colSpan="4" className="empty-cell">Loading...</td>
                  </tr>
                ) : bookingPayments.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="empty-cell">No payments recorded yet.</td>
                  </tr>
                ) : (
                  bookingPayments.map((pay) => (
                    <tr key={pay.Payment_Id}>
                      <td className="text-muted">#{pay.Payment_Id}</td>
                      <td className="font-medium">{pay.PaymentMethod}</td>
                      <td className="text-right font-semibold">{formatMoney(pay.Amount)}</td>
                      <td className="text-muted">{formatShortDate(pay.PaymentDate)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <div className="total-bar">
          <div>
            {remainingBalance === 0 ? (
              <span className="badge badge-free">
                {totalExpense === 0 ? 'Ready for checkout (no charges)' : 'Payment settled — ready for checkout'}
              </span>
            ) : (
              <span className="badge badge-warn">
                Clear {formatMoney(remainingBalance)} before checkout
              </span>
            )}
          </div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!canCheckout || checkingOut}
            onClick={() => setConfirmCheckoutOpen(true)}
          >
            <LogOut size={15} /> {checkingOut ? 'Checking out...' : 'Checkout'}
          </button>
        </div>

        {confirmCheckoutOpen && (
          <Modal
            title="Confirm Checkout"
            onClose={() => setConfirmCheckoutOpen(false)}
            footer={
              <>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setConfirmCheckoutOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={checkingOut}
                  onClick={handleCheckout}
                >
                  {checkingOut ? 'Processing...' : 'Confirm Checkout'}
                </button>
              </>
            }
          >
            <p style={{ margin: 0 }}>
              Checkout <strong>{selectedBooking.Full_Name}</strong> from{' '}
              <strong>Room {selectedBooking.Room_NO}</strong>?
            </p>
            <div className="kv-grid">
              <div>
                <div className="kv-label">Total Expense</div>
                <div className="kv-value">{formatMoney(totalExpense)}</div>
              </div>
              <div>
                <div className="kv-label">Total Paid</div>
                <div className="kv-value">{formatMoney(totalPaid)}</div>
              </div>
            </div>
            <div className="text-muted" style={{ fontSize: 12 }}>
              Record will move to Customer History and Room {selectedBooking.Room_NO} will become free.
            </div>
          </Modal>
        )}
      </>
    );
  }

  return (
    <>
      <header className="page-header">
        <h1 className="page-title">Active Bookings</h1>
        <div className="header-actions">
          <div className="search-wrap">
            <Search size={14} />
            <input
              type="search"
              className="input"
              placeholder="Search bookings..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button type="button" className="btn btn-primary" onClick={openNewBooking}>
            <Plus size={15} /> New Booking
          </button>
        </div>
      </header>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Booking ID</th>
              <th>Guest</th>
              <th>Contact</th>
              <th>Room</th>
              <th>Check-In</th>
              <th className="text-right">Expenses</th>
              <th className="text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredBookings.length === 0 ? (
              <tr>
                <td colSpan="7" className="empty-cell">
                  No active bookings.
                </td>
              </tr>
            ) : (
              filteredBookings.map((b) => (
                <tr
                  key={b.Booking_Id}
                  className="clickable"
                  onClick={() => openBookingDetails(b)}
                >
                  <td className="text-muted">#{b.Booking_Id}</td>
                  <td className="font-medium">{b.Full_Name}</td>
                  <td>{b.ContactNo}</td>
                  <td>
                    <span className="badge badge-booked">Room {b.Room_NO}</span>
                  </td>
                  <td className="text-muted">{formatShortDate(b.CheckInDate)}</td>
                  <td className="text-right font-semibold">
                    {formatMoney(b.Total_Expense)}
                  </td>
                  <td className="text-right">
                    <div className="row-inline" style={{ justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          openBookingDetails(b);
                        }}
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon"
                        title="Change Room"
                        aria-label={`Edit booking ${b.Booking_Id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditBooking(b);
                        }}
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon btn-danger"
                        title="Delete Booking"
                        aria-label={`Delete booking ${b.Booking_Id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget(b);
                        }}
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

      {newOpen && (
        <Modal
          title="New Booking"
          wide
          onClose={() => setNewOpen(false)}
          footer={
            <>
              <button type="button" className="btn" onClick={() => setNewOpen(false)}>
                Cancel
              </button>
              <button
                type="submit"
                form="new-booking-form"
                className="btn btn-primary"
                disabled={savingBooking || freeRooms.length === 0}
              >
                {savingBooking ? 'Creating...' : 'Create Booking'}
              </button>
            </>
          }
        >
          <form id="new-booking-form" noValidate onSubmit={handleCreateBooking} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {bookingError && <div className="alert alert-error">{bookingError}</div>}

            <div className="tabs">
              <button
                type="button"
                className={`tab-btn${guestMode === 'new' ? ' active' : ''}`}
                onClick={() => setGuestMode('new')}
              >
                New Guest
              </button>
              <button
                type="button"
                className={`tab-btn${guestMode === 'existing' ? ' active' : ''}`}
                onClick={() => setGuestMode('existing')}
              >
                Existing Guest
              </button>
            </div>

            {guestMode === 'new' ? (
              <div className="form-grid">
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <label htmlFor="g-name">Full Name</label>
                  <input
                    id="g-name"
                    className="input"
                    required
                    value={guestForm.Full_Name}
                    onChange={(e) => setGuestForm({ ...guestForm, Full_Name: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="g-contact">Contact No</label>
                  <input
                    id="g-contact"
                    className="input"
                    value={guestForm.ContactNo}
                    onChange={(e) => setGuestForm({ ...guestForm, ContactNo: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="g-address">Address</label>
                  <input
                    id="g-address"
                    className="input"
                    required
                    value={guestForm.Address}
                    onChange={(e) => setGuestForm({ ...guestForm, Address: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="g-idtype">ID Type</label>
                  <select
                    id="g-idtype"
                    className="select"
                    value={guestForm.IdType}
                    onChange={(e) => setGuestForm({ ...guestForm, IdType: e.target.value })}
                  >
                    {ID_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="g-idno">Identity No</label>
                  <input
                    id="g-idno"
                    className="input"
                    value={guestForm.Identity_NO}
                    onChange={(e) => setGuestForm({ ...guestForm, Identity_NO: e.target.value })}
                  />
                </div>
              </div>
            ) : (
              <div className="field">
                <label htmlFor="g-existing">Select Guest</label>
                {guests.length === 0 ? (
                  <div className="alert alert-warn">No guests found. Switch to New Guest.</div>
                ) : (
                  <select
                    id="g-existing"
                    className="select"
                    value={selectedGuestId}
                    onChange={(e) => setSelectedGuestId(e.target.value)}
                  >
                    {guests.map((g) => (
                      <option key={g.Guest_Id} value={g.Guest_Id}>
                        #{g.Guest_Id} — {g.Full_Name} ({g.ContactNo})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            <hr className="divider" />

            <div className="field">
              <label htmlFor="bk-room">Free Room</label>
              {freeRooms.length === 0 ? (
                <div className="alert alert-warn">No free rooms available.</div>
              ) : (
                <select
                  id="bk-room"
                  className="select"
                  value={selectedRoomId}
                  onChange={(e) => setSelectedRoomId(e.target.value)}
                >
                  {freeRooms.map((r) => (
                    <option key={r.Room_Id} value={r.Room_Id}>
                      Room {r.Room_NO} — {r.Room_Type} ({formatMoney(r.Room_Price)})
                    </option>
                  ))}
                </select>
              )}
            </div>
          </form>
        </Modal>
      )}

      {editTarget && (
        <Modal
          title={`Update Booking #${editTarget.Booking_Id}`}
          onClose={() => setEditTarget(null)}
          footer={
            <>
              <button
                type="button"
                className="btn"
                onClick={() => setEditTarget(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="edit-booking-form"
                className="btn btn-primary"
                disabled={updatingBooking}
              >
                {updatingBooking ? 'Updating...' : 'Update Booking'}
              </button>
            </>
          }
        >
          <form
            id="edit-booking-form"
            noValidate
            onSubmit={handleUpdateBooking}
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            {editError && <div className="alert alert-error">{editError}</div>}
            <div className="kv-grid">
              <div>
                <div className="kv-label">Guest</div>
                <div className="kv-value">{editTarget.Full_Name}</div>
              </div>
              <div>
                <div className="kv-label">Current Room</div>
                <div className="kv-value">Room {editTarget.Room_NO}</div>
              </div>
            </div>
            <div className="field">
              <label htmlFor="edit-bk-room">Assign Room</label>
              <select
                id="edit-bk-room"
                className="select"
                value={editRoomId}
                onChange={(e) => setEditRoomId(e.target.value)}
              >
                {editTarget.Room_Id && (
                  <option value={editTarget.Room_Id}>
                    Room {editTarget.Room_NO} — {editTarget.Room_Type} (Current)
                  </option>
                )}
                {freeRooms
                  .filter((r) => r.Room_Id !== editTarget.Room_Id)
                  .map((r) => (
                    <option key={r.Room_Id} value={r.Room_Id}>
                      Room {r.Room_NO} — {r.Room_Type} ({formatMoney(r.Room_Price)})
                    </option>
                  ))}
              </select>
            </div>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <Modal
          title="Delete Booking"
          onClose={() => setDeleteTarget(null)}
          footer={
            <>
              <button
                type="button"
                className="btn"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger-solid"
                disabled={deletingBooking}
                onClick={handleDeleteBooking}
              >
                {deletingBooking ? 'Deleting...' : 'Delete'}
              </button>
            </>
          }
        >
          <p style={{ margin: 0 }}>
            Delete booking <strong>#{deleteTarget.Booking_Id}</strong> for{' '}
            <strong>{deleteTarget.Full_Name}</strong> (Room {deleteTarget.Room_NO})?
          </p>
        </Modal>
      )}
    </>
  );
}
