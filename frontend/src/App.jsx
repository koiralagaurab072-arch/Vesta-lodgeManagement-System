import React, { useCallback, useEffect, useState } from 'react';
import { api, getToken, setToken } from './api';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import RoomsPage from './pages/RoomsPage';
import ActiveBookingsPage from './pages/ActiveBookingsPage';
import InventoryPage from './pages/InventoryPage';
import ConsumptionLogPage from './pages/ConsumptionLogPage';
import ExpensesPage from './pages/ExpensesPage';
import CustomerHistoryPage from './pages/CustomerHistoryPage';
import ReportsPage from './pages/ReportsPage';

export default function App() {
  const [authed, setAuthed] = useState(Boolean(getToken()));
  const [activePage, setActivePage] = useState('dashboard');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const [rooms, setRooms] = useState([]);
  const [guests, setGuests] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [guestExpenses, setGuestExpenses] = useState([]);
  const [guestPayments, setGuestPayments] = useState([]);
  const [guestHistory, setGuestHistory] = useState([]);
  const [hotelExpenses, setHotelExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [consumptionLogs, setConsumptionLogs] = useState([]);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const onUnauthorized = () => {
      setAuthed(false);
    };
    window.addEventListener('vesta:unauthorized', onUnauthorized);
    return () => window.removeEventListener('vesta:unauthorized', onUnauthorized);
  }, []);

  const refreshAll = useCallback(async () => {
    if (!getToken()) return;
    setLoading(true);
    try {
      const [
        roomsData,
        guestsData,
        bookingsData,
        guestExpData,
        paymentsData,
        historyData,
        hotelExpData,
        catData,
        prodData,
        invData,
        logData,
      ] = await Promise.all([
        api.getRooms(),
        api.getGuests(),
        api.getActiveBookings(),
        api.getGuestExpenses(),
        api.getGuestPayments(),
        api.getGuestHistory(),
        api.getHotelExpenses(),
        api.getCategories(),
        api.getProducts(),
        api.getInventory(),
        api.getConsumptionLog(),
      ]);

      // Enrich active bookings using original backend endpoints (which omit Guest_Id, Room_Id, totals)
      const enrichedBookings = bookingsData.map((b) => {
        const room = roomsData.find((r) => Number(r.Room_NO) === Number(b.Room_NO));
        const guest =
          guestsData.find(
            (g) => g.Full_Name === b.Full_Name && String(g.ContactNo || '') === String(b.ContactNo || '')
          ) || guestsData.find((g) => g.Full_Name === b.Full_Name);
        const totalExp = guestExpData
          .filter(
            (e) => Number(e.Room_NO) === Number(b.Room_NO) && e.Full_Name === b.Full_Name
          )
          .reduce((sum, e) => sum + (Number(e.sub_total ?? e.Sub_total) || 0), 0);
        const totalPaid = paymentsData
          .filter(
            (p) => Number(p.Room_NO) === Number(b.Room_NO) && p.Full_Name === b.Full_Name
          )
          .reduce((sum, p) => sum + (Number(p.Amount) || 0), 0);

        return {
          ...b,
          Room_Id: b.Room_Id ?? room?.Room_Id ?? null,
          Room_Type: b.Room_Type ?? room?.Room_Type ?? '',
          Room_Price: b.Room_Price ?? room?.Room_Price ?? 0,
          Guest_Id: b.Guest_Id ?? guest?.Guest_Id ?? null,
          Address: b.Address ?? guest?.Address ?? '',
          Identity_NO: b.Identity_NO ?? guest?.Identity_NO ?? '',
          IdType: b.IdType ?? guest?.IdType ?? '',
          Total_Expense: b.Total_Expense ?? totalExp,
          Total_Paid: b.Total_Paid ?? totalPaid,
        };
      });

      // Enrich guest history with Guest_Id from Guest table
      const enrichedHistory = historyData.map((h) => {
        const guest =
          guestsData.find(
            (g) => g.Full_Name === h.Guest_Name && String(g.ContactNo || '') === String(h.ContactNo || '')
          ) ||
          guestsData.find((g) => h.Identity_NO && g.Identity_NO === h.Identity_NO) ||
          guestsData.find((g) => g.Full_Name === h.Guest_Name);
        return {
          ...h,
          Guest_Id: h.Guest_Id ?? guest?.Guest_Id ?? null,
        };
      });

      // Enrich inventory with Product_Id from Products table
      const enrichedInventory = invData.map((item) => {
        const prod =
          prodData.find(
            (p) => p.Product_Name === item.Product_Name && p.Category_Name === item.Category_Name
          ) || prodData.find((p) => p.Product_Name === item.Product_Name);
        return {
          ...item,
          Product_Id: item.Product_Id ?? prod?.Product_Id ?? null,
        };
      });

      setRooms(roomsData);
      setGuests(guestsData);
      setBookings(enrichedBookings);
      setGuestExpenses(guestExpData);
      setGuestPayments(paymentsData);
      setGuestHistory(enrichedHistory);
      setHotelExpenses(hotelExpData);
      setCategories(catData);
      setProducts(prodData);
      setInventory(enrichedInventory);
      setConsumptionLogs(logData);
    } catch (err) {
      if (err.status !== 401) {
        notify(err.message || 'Failed to load data.', 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    if (authed) {
      refreshAll();
    }
  }, [authed, refreshAll]);

  const handleLogout = () => {
    setToken('');
    setAuthed(false);
    setActivePage('dashboard');
  };

  if (!authed) {
    return (
      <LoginPage
        onLoginSuccess={() => {
          setAuthed(true);
          setActivePage('dashboard');
        }}
      />
    );
  }

  return (
    <>
      <Layout
        activePage={activePage}
        onNavigate={setActivePage}
        activeCount={bookings.length}
        onLogout={handleLogout}
      >
        {loading && rooms.length === 0 ? (
          <div className="panel panel-pad empty-cell">Loading...</div>
        ) : activePage === 'dashboard' ? (
          <DashboardPage
            rooms={rooms}
            bookings={bookings}
            inventory={inventory}
            hotelExpenses={hotelExpenses}
            guestPayments={guestPayments}
            guestHistory={guestHistory}
            onNavigate={setActivePage}
          />
        ) : activePage === 'rooms' ? (
          <RoomsPage rooms={rooms} onRefresh={refreshAll} notify={notify} />
        ) : activePage === 'bookings' ? (
          <ActiveBookingsPage
            bookings={bookings}
            rooms={rooms}
            guests={guests}
            onRefresh={refreshAll}
            notify={notify}
            onNavigate={setActivePage}
          />
        ) : activePage === 'inventory' ? (
          <InventoryPage
            inventory={inventory}
            products={products}
            categories={categories}
            onRefresh={refreshAll}
            notify={notify}
          />
        ) : activePage === 'consumption' ? (
          <ConsumptionLogPage logs={consumptionLogs} />
        ) : activePage === 'expenses' ? (
          <ExpensesPage
            hotelExpenses={hotelExpenses}
            onRefresh={refreshAll}
            notify={notify}
          />
        ) : activePage === 'history' ? (
          <CustomerHistoryPage history={guestHistory} />
        ) : (
          <ReportsPage
            guestHistory={guestHistory}
            guestPayments={guestPayments}
            hotelExpenses={hotelExpenses}
          />
        )}
      </Layout>

      {toast && (
        <div className={`toast ${toast.type}`} role="status">
          {toast.message}
        </div>
      )}
    </>
  );
}
