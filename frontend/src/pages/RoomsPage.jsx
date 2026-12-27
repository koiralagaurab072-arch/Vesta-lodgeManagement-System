import React, { useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { api } from '../api';
import Modal from '../components/Modal';
import { formatMoney } from '../utils';

const EMPTY_FORM = {
  Room_NO: '',
  Room_Type: '',
  Room_Price: '',
  Room_Status: 'Available',
};

export default function RoomsPage({ rooms, onRefresh, notify }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (room) => {
    setEditingId(room.Room_Id);
    setForm({
      Room_NO: String(room.Room_NO ?? ''),
      Room_Type: room.Room_Type ?? '',
      Room_Price: String(room.Room_Price ?? ''),
      Room_Status: room.Room_Status || 'Available',
    });
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const payload = {
      Room_NO: form.Room_NO === '' ? '' : Number(form.Room_NO),
      Room_Type: form.Room_Type.trim(),
      Room_Price: form.Room_Price === '' ? '' : Number(form.Room_Price),
      Room_Status: form.Room_Status,
    };

    setSaving(true);
    try {
      if (editingId) {
        const res = await api.updateRoom(editingId, payload);
        notify(res?.message || `Room ${payload.Room_NO} updated.`, 'success');
      } else {
        const res = await api.createRoom(payload);
        notify(res?.message || `Room ${payload.Room_NO} added.`, 'success');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setError(err.message);
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await api.deleteRoom(deleteTarget.Room_Id);
      notify(res?.message || `Room ${deleteTarget.Room_NO} deleted.`, 'success');
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const statusKey = (status) => {
    const s = String(status || '').toLowerCase();
    if (s === 'occupied') return 'booked';
    if (s === 'available') return 'free';
    return 'maintenance';
  };

  const renderBadge = (status) => {
    const key = statusKey(status);
    if (key === 'booked') return <span className="badge badge-booked">Booked</span>;
    if (key === 'free') return <span className="badge badge-free">Free</span>;
    return <span className="badge badge-warn">Maintenance</span>;
  };

  return (
    <>
      <header className="page-header">
        <h1 className="page-title">Rooms</h1>
        <button type="button" className="btn btn-primary" onClick={openAdd}>
          <Plus size={15} /> Add Room
        </button>
      </header>

      {rooms.length === 0 ? (
        <div className="panel panel-pad empty-cell">No rooms yet. Add a room to start.</div>
      ) : (
        <div className="rooms-cards">
          {rooms.map((room) => (
            <article key={room.Room_Id} className={`room-card ${statusKey(room.Room_Status)}`}>
              <div className="room-card-top">
                <div>
                  <div className="room-card-num">Room {room.Room_NO}</div>
                  <h2 className="room-card-title">{room.Room_Type}</h2>
                </div>
                {renderBadge(room.Room_Status)}
              </div>

              <div className="room-card-bottom">
                <span className="font-semibold">{formatMoney(room.Room_Price)}</span>
                <div className="row-inline">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => openEdit(room)}
                  >
                    <Pencil size={13} /> Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    aria-label={`Delete room ${room.Room_NO}`}
                    onClick={() => setDeleteTarget(room)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {modalOpen && (
        <Modal
          title={editingId ? 'Update Room' : 'Add Room'}
          onClose={() => setModalOpen(false)}
          footer={
            <>
              <button type="button" className="btn" onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button
                type="submit"
                form="room-form"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving ? 'Saving...' : editingId ? 'Update' : 'Add Room'}
              </button>
            </>
          }
        >
          <form id="room-form" noValidate className="form-grid" onSubmit={handleSubmit}>
            {error && (
              <div className="alert alert-error" style={{ gridColumn: '1 / -1' }}>
                {error}
              </div>
            )}
            <div className="field">
              <label htmlFor="rm-no">Room No</label>
              <input
                id="rm-no"
                type="number"
                required
                className="input"
                value={form.Room_NO}
                onChange={(e) => setForm({ ...form, Room_NO: e.target.value })}
                placeholder="101"
              />
            </div>
            <div className="field">
              <label htmlFor="rm-price">Price (Rs)</label>
              <input
                id="rm-price"
                type="number"
                min="0"
                step="0.01"
                required
                className="input"
                value={form.Room_Price}
                onChange={(e) => setForm({ ...form, Room_Price: e.target.value })}
                placeholder="2500"
              />
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label htmlFor="rm-type">Room Type</label>
              <input
                id="rm-type"
                type="text"
                required
                className="input"
                value={form.Room_Type}
                onChange={(e) => setForm({ ...form, Room_Type: e.target.value })}
                placeholder="Deluxe King"
              />
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label htmlFor="rm-status">Status</label>
              <select
                id="rm-status"
                className="select"
                value={form.Room_Status}
                onChange={(e) => setForm({ ...form, Room_Status: e.target.value })}
              >
                <option value="Available">Free (Available)</option>
                <option value="Occupied">Booked (Occupied)</option>
                <option value="Maintenance">Maintenance</option>
              </select>
            </div>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <Modal
          title="Delete Room"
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
                disabled={saving}
                onClick={confirmDelete}
              >
                {saving ? 'Deleting...' : 'Delete'}
              </button>
            </>
          }
        >
          <p style={{ margin: 0 }}>
            Delete <strong>Room {deleteTarget.Room_NO}</strong> ({deleteTarget.Room_Type})?
          </p>
        </Modal>
      )}
    </>
  );
}
