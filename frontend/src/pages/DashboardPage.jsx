import React, { useMemo, useState } from 'react';
import { ArrowRight, Banknote, Receipt, Package, Clock } from 'lucide-react';
import Modal from '../components/Modal';
import { daysUntil, formatMoney, formatShortDate, isToday } from '../utils';

const LOW_STOCK_THRESHOLD = 10;

export default function DashboardPage({
  rooms,
  bookings,
  inventory,
  hotelExpenses,
  guestPayments,
  guestHistory,
  onNavigate,
}) {
  const [filter, setFilter] = useState('all');
  const [selectedRoom, setSelectedRoom] = useState(null);

  const todayLabel = formatShortDate(new Date());

  const bookingByRoomId = useMemo(() => {
    const map = {};
    bookings.forEach((b) => {
      map[b.Room_Id] = b;
    });
    return map;
  }, [bookings]);

  const metrics = useMemo(() => {
    const paidFromActive = guestPayments
      .filter((p) => isToday(p.PaymentDate))
      .reduce((sum, p) => sum + (Number(p.Amount) || 0), 0);
    const paidFromHistory = guestHistory
      .filter((h) => isToday(h.CheckOut_Date))
      .reduce((sum, h) => sum + (Number(h.Total_Paid) || 0), 0);
    const todayRevenue = paidFromActive + paidFromHistory;

    const todayExpRows = hotelExpenses.filter((e) => isToday(e.ExpenseDate));
    const todayExpenses = todayExpRows.reduce((sum, e) => sum + (Number(e.cost) || 0), 0);

    return {
      todayRevenue,
      todayExpenses,
      todayExpenseCount: todayExpRows.length,
    };
  }, [guestPayments, guestHistory, hotelExpenses]);

  const roomCounts = useMemo(() => {
    let booked = 0;
    let free = 0;
    rooms.forEach((r) => {
      const s = String(r.Room_Status || '').toLowerCase();
      if (s === 'occupied') booked += 1;
      else if (s === 'available') free += 1;
    });
    return { all: rooms.length, booked, free };
  }, [rooms]);

  const filteredRooms = useMemo(() => {
    return rooms.filter((r) => {
      const s = String(r.Room_Status || '').toLowerCase();
      if (filter === 'booked') return s === 'occupied';
      if (filter === 'free') return s === 'available';
      return true;
    });
  }, [rooms, filter]);

  const lowStockItems = useMemo(() => {
    return inventory
      .filter((i) => Number(i.Quantity) <= LOW_STOCK_THRESHOLD)
      .sort((a, b) => Number(a.Quantity) - Number(b.Quantity))
      .slice(0, 6);
  }, [inventory]);

  const nearExpiryItems = useMemo(() => {
    return inventory
      .map((i) => ({ ...i, daysLeft: daysUntil(i.Expiry_Date) }))
      .filter((i) => i.daysLeft !== null && i.daysLeft <= 7 && Number(i.Quantity) > 0)
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 4);
  }, [inventory]);

  const statusKey = (status) => {
    const s = String(status || '').toLowerCase();
    if (s === 'occupied') return 'booked';
    if (s === 'available') return 'free';
    return 'maintenance';
  };

  return (
    <>
      <header className="page-header">
        <h1 className="page-title">Dashboard</h1>
        <span className="header-date">{todayLabel}</span>
      </header>

      <section className="kpi-grid" aria-label="Daily totals">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Today&apos;s Revenue</span>
            <Banknote size={16} />
          </div>
          <div className="kpi-value">{formatMoney(metrics.todayRevenue)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Today&apos;s Expenses</span>
            <Receipt size={16} />
          </div>
          <div className="kpi-value">{formatMoney(metrics.todayExpenses)}</div>
          <div className="kpi-sub">
            {metrics.todayExpenseCount} {metrics.todayExpenseCount === 1 ? 'entry' : 'entries'}
          </div>
        </div>
      </section>

      <div className="dash-split">
        <section className="panel panel-pad">
          <div className="panel-header">
            <h2 className="panel-title">Rooms</h2>
            <div className="chip-group" role="group" aria-label="Filter rooms">
              <button
                type="button"
                className={`chip${filter === 'all' ? ' active' : ''}`}
                onClick={() => setFilter('all')}
              >
                All ({roomCounts.all})
              </button>
              <button
                type="button"
                className={`chip booked${filter === 'booked' ? ' active' : ''}`}
                onClick={() => setFilter('booked')}
              >
                Booked ({roomCounts.booked})
              </button>
              <button
                type="button"
                className={`chip free${filter === 'free' ? ' active' : ''}`}
                onClick={() => setFilter('free')}
              >
                Free ({roomCounts.free})
              </button>
            </div>
          </div>

          {filteredRooms.length === 0 ? (
            <div className="empty-cell">No rooms found.</div>
          ) : (
            <div className="room-grid">
              {filteredRooms.map((room) => {
                const key = statusKey(room.Room_Status);
                const guest = bookingByRoomId[room.Room_Id];
                return (
                  <button
                    key={room.Room_Id}
                    type="button"
                    className={`room-tile ${key}`}
                    onClick={() => setSelectedRoom({ room, guest, key })}
                  >
                    <div className="room-tile-top">
                      <span className="room-num">{room.Room_NO}</span>
                      <span className={`status-dot ${key}`} aria-label={key} />
                    </div>
                    <div>
                      <div className="room-tile-type">{room.Room_Type}</div>
                      <div className="room-tile-meta">
                        {key === 'booked'
                          ? guest?.Full_Name || 'Occupied'
                          : key === 'free'
                            ? formatMoney(room.Room_Price)
                            : 'Maintenance'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <aside className="panel panel-pad">
          <div className="panel-header">
            <h2 className="panel-title">Low Stock</h2>
            <button
              type="button"
              className="btn-link"
              onClick={() => onNavigate('inventory')}
            >
              Inventory <ArrowRight size={14} />
            </button>
          </div>

          <div
            className="alert alert-low-solid row-inline"
            style={{ justifyContent: 'space-between', marginBottom: 10 }}
          >
            <span className="font-semibold">
              {lowStockItems.length} low {lowStockItems.length === 1 ? 'item' : 'items'}
            </span>
            <Package size={15} />
          </div>

          {lowStockItems.length === 0 ? (
            <div className="text-muted" style={{ fontSize: 13 }}>
              All stock above {LOW_STOCK_THRESHOLD}.
            </div>
          ) : (
            <ul className="simple-list">
              {lowStockItems.map((item) => (
                <li key={item.Inventory_Id}>
                  <div>
                    <div className="font-medium">{item.Product_Name}</div>
                    <div className="text-muted" style={{ fontSize: 11 }}>
                      Batch {item.Batch_No}
                    </div>
                  </div>
                  <span className="badge badge-low-solid">{item.Quantity}</span>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>

      <section className="panel panel-pad">
        <div className="panel-header">
          <div className="row-inline">
            <Clock size={15} />
            <h2 className="panel-title">Near Expiry</h2>
            <span className="badge badge-warn">{nearExpiryItems.length}</span>
          </div>
          <button
            type="button"
            className="btn-link"
            onClick={() => onNavigate('inventory')}
          >
            Inventory <ArrowRight size={14} />
          </button>
        </div>

        {nearExpiryItems.length === 0 ? (
          <div className="text-muted" style={{ fontSize: 13 }}>
            No items expiring within 7 days.
          </div>
        ) : (
          <div className="expiry-grid">
            {nearExpiryItems.map((item) => (
              <div
                key={item.Inventory_Id}
                className={`expiry-card${item.daysLeft < 0 ? ' expiry-alert' : ''}`}
              >
                <div className="row-inline" style={{ justifyContent: 'space-between' }}>
                  <span className="text-muted" style={{ fontSize: 11 }}>
                    {item.Category_Name}
                  </span>
                  <span
                    className={`badge ${item.daysLeft < 0 ? 'badge-booked' : 'badge-warn'}`}
                  >
                    {item.daysLeft < 0
                      ? 'Expired'
                      : item.daysLeft === 0
                        ? 'Today'
                        : `${item.daysLeft}d`}
                  </span>
                </div>
                <div className="font-semibold" style={{ fontSize: 13 }}>
                  {item.Product_Name}
                </div>
                <div className="text-muted" style={{ fontSize: 12 }}>
                  {item.Quantity} units · {formatShortDate(item.Expiry_Date)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {selectedRoom && (
        <Modal
          title={`Room ${selectedRoom.room.Room_NO}`}
          onClose={() => setSelectedRoom(null)}
          footer={
            <>
              <button
                type="button"
                className="btn"
                onClick={() => setSelectedRoom(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setSelectedRoom(null);
                  onNavigate('rooms');
                }}
              >
                Open Rooms
              </button>
            </>
          }
        >
          <div className="kv-grid">
            <div>
              <div className="kv-label">Status</div>
              <div className="kv-value">
                <span
                  className={`badge ${
                    selectedRoom.key === 'booked'
                      ? 'badge-booked'
                      : selectedRoom.key === 'free'
                        ? 'badge-free'
                        : 'badge-warn'
                  }`}
                >
                  {selectedRoom.key === 'booked'
                    ? 'Booked'
                    : selectedRoom.key === 'free'
                      ? 'Free'
                      : 'Maintenance'}
                </span>
              </div>
            </div>
            <div>
              <div className="kv-label">Type</div>
              <div className="kv-value">{selectedRoom.room.Room_Type}</div>
            </div>
            <div>
              <div className="kv-label">Rate</div>
              <div className="kv-value">{formatMoney(selectedRoom.room.Room_Price)}</div>
            </div>
            {selectedRoom.guest && (
              <div>
                <div className="kv-label">Guest</div>
                <div className="kv-value">{selectedRoom.guest.Full_Name}</div>
              </div>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
