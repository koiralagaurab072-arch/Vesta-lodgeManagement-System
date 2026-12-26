const TOKEN_KEY = 'vesta_token';

// Always uses Vite proxy (/api -> http://localhost:3002) so the original backend stays untouched.
const API_BASE = import.meta.env.VITE_API_URL || '/api';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function getApiMessage(res, fallback = 'Done.') {
  return res?.message || res?.messsage || res?.Error || res?.error || fallback;
}

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  let data = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }

  if (res.status === 401 && path !== '/login') {
    setToken('');
    window.dispatchEvent(new Event('vesta:unauthorized'));
  }

  if (!res.ok) {
    const err = new Error(
      data?.message || data?.messsage || data?.Error || data?.error || `Request failed (${res.status})`
    );
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

async function safeGetList(path, pick) {
  try {
    const res = await apiRequest(path);
    const list = pick(res);
    return Array.isArray(list) ? list : [];
  } catch (err) {
    // Original backend returns 404 when tables are empty
    if (err.status === 404) return [];
    throw err;
  }
}

export const api = {
  login: (username, password) =>
    apiRequest('/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  // Rooms
  getRooms: () => safeGetList('/room', (res) => res?.Rooms),
  createRoom: (payload) =>
    apiRequest('/room', { method: 'POST', body: JSON.stringify(payload) }),
  updateRoom: (id, payload) =>
    apiRequest(`/room/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteRoom: async (id) => {
    // Original DeleteRoom does not send a response on success, so avoid hanging forever.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
      return await apiRequest(`/room/${id}`, {
        method: 'DELETE',
        signal: controller.signal,
      });
    } catch (err) {
      if (err.name === 'AbortError') {
        return { message: 'Delete request sent.' };
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  },

  // Guests
  getGuests: () => safeGetList('/guest', (res) => res?.guest),
  createGuest: (payload) =>
    apiRequest('/guest', { method: 'POST', body: JSON.stringify(payload) }),

  // Active Bookings
  getActiveBookings: () => safeGetList('/activeBooking', (res) => res?.booking),
  getActiveBooking: async (id) => {
    const res = await apiRequest(`/activeBooking/${id}`);
    return res?.data || null;
  },
  createActiveBooking: (payload) =>
    apiRequest('/activeBooking', { method: 'POST', body: JSON.stringify(payload) }),
  updateActiveBooking: (bookingId, Room_Id) =>
    apiRequest(`/activeBooking/${bookingId}`, {
      method: 'PUT',
      body: JSON.stringify({ Room_Id }),
    }),
  deleteActiveBooking: (bookingId) =>
    apiRequest(`/activeBooking/${bookingId}`, { method: 'DELETE' }),

  // Guest Expenses (uses ?bookingId= added in VestaLodgeApp copy)
  getGuestExpenses: (bookingId) => {
    const query = bookingId ? `?bookingId=${encodeURIComponent(bookingId)}` : '';
    return safeGetList(`/guestExpenses${query}`, (res) => res?.Expenses);
  },
  addGuestExpenses: (Booking_id, Expenses) =>
    apiRequest('/guestExpenses', {
      method: 'POST',
      body: JSON.stringify({ Booking_id, Expenses }),
    }),

  // Guest Payments (uses ?bookingId= added in VestaLodgeApp copy)
  getGuestPayments: (bookingId) => {
    const query = bookingId ? `?bookingId=${encodeURIComponent(bookingId)}` : '';
    return safeGetList(`/guestPayment${query}`, (res) => res?.GetAllPayment);
  },
  addGuestPayments: (Booking_id, payments) =>
    apiRequest('/guestPayment', {
      method: 'POST',
      body: JSON.stringify({ Booking_id, payments }),
    }),

  // Checkout & History
  checkoutGuest: (Booking_id) =>
    apiRequest('/checkout', {
      method: 'POST',
      body: JSON.stringify({ Booking_id }),
    }),
  getGuestHistory: () => safeGetList('/guesthistory', (res) => res?.history),

  // Hotel Expenses
  getHotelExpenses: () => safeGetList('/hotelExpenses', (res) => res?.Expenses),
  addHotelExpense: (expense) =>
    apiRequest('/hotelExpenses', {
      method: 'POST',
      body: JSON.stringify({ Expenses: [expense] }),
    }),
  updateHotelExpense: (id, payload) =>
    apiRequest(`/hotelExpenses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteHotelExpense: (id) =>
    apiRequest(`/hotelExpenses/${id}`, { method: 'DELETE' }),

  // Inventory
  getCategories: () => safeGetList('/categories', (res) => res),
  addCategory: (Category_Name) =>
    apiRequest('/categories', {
      method: 'POST',
      body: JSON.stringify({ Category_Name }),
    }),
  deleteCategory: (id) =>
    apiRequest(`/categories/${id}`, { method: 'DELETE' }),

  getProducts: () => safeGetList('/products', (res) => res),
  addProduct: (payload) =>
    apiRequest('/products', { method: 'POST', body: JSON.stringify(payload) }),

  getInventory: () => safeGetList('/inventory', (res) => res),
  addInventory: (payload) =>
    apiRequest('/inventory', { method: 'POST', body: JSON.stringify(payload) }),
  updateInventory: (id, payload) =>
    apiRequest(`/inventory/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteInventory: (id) =>
    apiRequest(`/inventory/${id}`, { method: 'DELETE' }),

  deductInventory: (Product_Id, Deduct_Quantity) =>
    apiRequest('/deductProduct', {
      method: 'POST',
      body: JSON.stringify({ Product_Id, Deduct_Quantity }),
    }),
  getConsumptionLog: () => safeGetList('/inventoryUses', (res) => res),
};
