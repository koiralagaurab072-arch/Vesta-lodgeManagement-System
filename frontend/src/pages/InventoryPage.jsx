import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Search, MinusCircle, FolderPlus } from 'lucide-react';
import { api } from '../api';
import Modal from '../components/Modal';
import { daysUntil, formatMoney, formatShortDate, toDateInputValue } from '../utils';

const EMPTY_INV = {
  Product_Id: '',
  Batch_No: '',
  Quantity: '',
  Price: '',
  Expiry_Date: '',
};

export default function InventoryPage({
  inventory,
  products,
  categories,
  onRefresh,
  notify,
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'low' | 'expiry'

  // Add/Edit inventory modal
  const [invModalOpen, setInvModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [invForm, setInvForm] = useState(EMPTY_INV);
  const [invError, setInvError] = useState('');
  const [saving, setSaving] = useState(false);

  // Deduct stock modal
  const [deductOpen, setDeductOpen] = useState(false);
  const [deductForm, setDeductForm] = useState({ Product_Id: '', Deduct_Quantity: '' });
  const [deductError, setDeductError] = useState('');

  // Manage Category/Product modal (keeps Inventory table clean with ONLY inventory details)
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [prodForm, setProdForm] = useState({ Category_Id: '', Product_Name: '' });
  const [catalogError, setCatalogError] = useState('');

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((item) => {
      if (filter === 'low' && Number(item.Quantity) > 10) return false;
      if (filter === 'expiry') {
        const d = daysUntil(item.Expiry_Date);
        if (d === null || d > 7) return false;
      }
      if (!q) return true;
      return (
        String(item.Product_Name || '').toLowerCase().includes(q) ||
        String(item.Category_Name || '').toLowerCase().includes(q) ||
        String(item.Batch_No || '').toLowerCase().includes(q)
      );
    });
  }, [inventory, filter, search]);

  const openAddInventory = () => {
    setEditingId(null);
    setInvForm({
      ...EMPTY_INV,
      Product_Id: products[0]?.Product_Id ? String(products[0].Product_Id) : '',
    });
    setInvError('');
    setInvModalOpen(true);
  };

  const openEditInventory = (item) => {
    setEditingId(item.Inventory_Id);
    setInvForm({
      Product_Id: String(item.Product_Id || ''),
      Batch_No: item.Batch_No || '',
      Quantity: String(item.Quantity ?? ''),
      Price: String(item.Price ?? ''),
      Expiry_Date: toDateInputValue(item.Expiry_Date),
    });
    setInvError('');
    setInvModalOpen(true);
  };

  const handleSaveInventory = async (e) => {
    e.preventDefault();
    setInvError('');
    const payload = {
      Product_Id: invForm.Product_Id === '' ? '' : Number(invForm.Product_Id),
      Batch_No: invForm.Batch_No.trim(),
      Quantity: invForm.Quantity === '' ? null : Number(invForm.Quantity),
      Price: invForm.Price === '' ? '' : Number(invForm.Price),
      Expiry_Date: invForm.Expiry_Date,
    };

    setSaving(true);
    try {
      if (editingId) {
        const res = await api.updateInventory(editingId, payload);
        notify(res?.message || 'Inventory updated.', 'success');
      } else {
        const selectedProd = products.find(
          (p) => Number(p.Product_Id) === Number(payload.Product_Id)
        );
        const normBatch = payload.Batch_No.trim().toLowerCase();
        const normExpiry = toDateInputValue(payload.Expiry_Date);
        const existing =
          payload.Product_Id &&
          normBatch &&
          payload.Quantity !== null &&
          !Number.isNaN(payload.Quantity)
            ? inventory.find((item) => {
                const sameId = Number(item.Product_Id) === Number(payload.Product_Id);
                const sameProduct =
                  !selectedProd ||
                  String(item.Product_Name || '').trim().toLowerCase() ===
                    String(selectedProd.Product_Name || '').trim().toLowerCase();
                const sameCategory =
                  !selectedProd ||
                  String(item.Category_Name || '').trim().toLowerCase() ===
                    String(selectedProd.Category_Name || '').trim().toLowerCase();
                const sameBatch =
                  String(item.Batch_No || '').trim().toLowerCase() === normBatch;
                const sameExpiry = toDateInputValue(item.Expiry_Date) === normExpiry;
                return sameId && sameProduct && sameCategory && sameBatch && sameExpiry;
              })
            : null;

        if (existing) {
          const mergedPayload = {
            ...payload,
            Quantity: (Number(existing.Quantity) || 0) + Number(payload.Quantity),
            Price: payload.Price === '' ? Number(existing.Price) : payload.Price,
          };
          const res = await api.updateInventory(existing.Inventory_Id, mergedPayload);
          notify(res?.message || 'Inventory updated.', 'success');
        } else {
          const res = await api.addInventory(payload);
          notify(res?.message || 'Inventory added.', 'success');
        }
      }
      setInvModalOpen(false);
      await onRefresh();
    } catch (err) {
      setInvError(err.message);
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const openDeduct = (presetProductId = '') => {
    setDeductError('');
    setDeductForm({
      Product_Id: String(presetProductId || products[0]?.Product_Id || ''),
      Deduct_Quantity: '1',
    });
    setDeductOpen(true);
  };

  const handleDeduct = async (e) => {
    e.preventDefault();
    setDeductError('');
    const productId = deductForm.Product_Id === '' ? '' : Number(deductForm.Product_Id);
    const qty = deductForm.Deduct_Quantity === '' ? '' : Number(deductForm.Deduct_Quantity);
    setSaving(true);
    try {
      const res = await api.deductInventory(productId, qty);
      setDeductOpen(false);
      notify(res?.message || `Deducted ${qty} unit(s). Logged in Consumption Log.`, 'success');
      await onRefresh();
    } catch (err) {
      setDeductError(err.message);
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await api.deleteInventory(deleteTarget.Inventory_Id);
      setDeleteTarget(null);
      notify(res?.message || 'Inventory deleted.', 'success');
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    setCatalogError('');
    try {
      const res = await api.addCategory(catName.trim());
      setCatName('');
      notify(res?.message || 'Category added.', 'success');
      await onRefresh();
    } catch (err) {
      setCatalogError(err.message);
      notify(err.message, 'error');
    }
  };

  const handleAddProduct = async (e) => {
    e.preventDefault();
    setCatalogError('');
    try {
      const res = await api.addProduct({
        Category_Id: prodForm.Category_Id === '' ? '' : Number(prodForm.Category_Id),
        Product_Name: prodForm.Product_Name.trim(),
      });
      setProdForm({ ...prodForm, Product_Name: '' });
      notify(res?.message || 'Product added.', 'success');
      await onRefresh();
    } catch (err) {
      setCatalogError(err.message);
      notify(err.message, 'error');
    }
  };

  return (
    <>
      <header className="page-header">
        <h1 className="page-title">Inventory</h1>
        <div className="header-actions">
          <button
            type="button"
            className="btn"
            onClick={() => {
              setCatalogError('');
              setProdForm({
                Category_Id: categories[0]?.Category_Id ? String(categories[0].Category_Id) : '',
                Product_Name: '',
              });
              setCatalogOpen(true);
            }}
          >
            <FolderPlus size={14} /> Products
          </button>
          <button type="button" className="btn" onClick={() => openDeduct()}>
            <MinusCircle size={14} /> Use Stock
          </button>
          <button type="button" className="btn btn-primary" onClick={openAddInventory}>
            <Plus size={15} /> Add Inventory
          </button>
        </div>
      </header>

      <div className="filter-bar">
        <div className="chip-group">
          <button
            type="button"
            className={`chip${filter === 'all' ? ' active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All ({inventory.length})
          </button>
          <button
            type="button"
            className={`chip${filter === 'low' ? ' active' : ''}`}
            onClick={() => setFilter('low')}
          >
            Low Stock
          </button>
          <button
            type="button"
            className={`chip${filter === 'expiry' ? ' active' : ''}`}
            onClick={() => setFilter('expiry')}
          >
            Near Expiry
          </button>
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
              <th>Product</th>
              <th>Category</th>
              <th>Batch No</th>
              <th className="text-right">Qty</th>
              <th className="text-right">Price</th>
              <th>Entry Date</th>
              <th>Expiry Date</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan="9" className="empty-cell">
                  No inventory records.
                </td>
              </tr>
            ) : (
              filtered.map((item) => {
                const days = daysUntil(item.Expiry_Date);
                const isLow = Number(item.Quantity) <= 10;
                const isExpiring = days !== null && days <= 7;
                return (
                  <tr key={item.Inventory_Id} className={isExpiring ? 'inv-row-expiry' : ''}>
                    <td className="text-muted">#{item.Inventory_Id}</td>
                    <td className="font-medium">{item.Product_Name}</td>
                    <td>{item.Category_Name}</td>
                    <td>{item.Batch_No}</td>
                    <td className="text-right">
                      <span className={`badge ${isLow ? 'badge-warn' : 'badge-free'}`}>
                        {item.Quantity}
                      </span>
                    </td>
                    <td className="text-right">{formatMoney(item.Price)}</td>
                    <td className="text-muted">{formatShortDate(item.Entry_Date)}</td>
                    <td>
                      <span className={isExpiring ? 'badge badge-booked' : 'text-muted'}>
                        {formatShortDate(item.Expiry_Date)}
                      </span>
                    </td>
                    <td className="text-right">
                      <div className="row-inline" style={{ justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="btn btn-icon"
                          title="Use Stock"
                          aria-label={`Use ${item.Product_Name}`}
                          onClick={() => openDeduct(item.Product_Id)}
                        >
                          <MinusCircle size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-icon"
                          title="Edit"
                          aria-label={`Edit ${item.Product_Name}`}
                          onClick={() => openEditInventory(item)}
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-icon btn-danger"
                          title="Delete"
                          aria-label={`Delete ${item.Product_Name}`}
                          onClick={() => setDeleteTarget(item)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Inventory Modal */}
      {invModalOpen && (
        <Modal
          title={editingId ? 'Update Inventory' : 'Add Inventory'}
          onClose={() => setInvModalOpen(false)}
          footer={
            <>
              <button type="button" className="btn" onClick={() => setInvModalOpen(false)}>
                Cancel
              </button>
              <button
                type="submit"
                form="inv-form"
                className="btn btn-primary"
                disabled={saving || products.length === 0}
              >
                {saving ? 'Saving...' : editingId ? 'Update' : 'Add'}
              </button>
            </>
          }
        >
          <form id="inv-form" noValidate className="form-grid" onSubmit={handleSaveInventory}>
            {invError && (
              <div className="alert alert-error" style={{ gridColumn: '1 / -1' }}>
                {invError}
              </div>
            )}
            {products.length === 0 && (
              <div className="alert alert-warn" style={{ gridColumn: '1 / -1' }}>
                Add a category and product first via the Products button.
              </div>
            )}
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label htmlFor="inv-product">Product</label>
              <select
                id="inv-product"
                className="select"
                required
                value={invForm.Product_Id}
                onChange={(e) => setInvForm({ ...invForm, Product_Id: e.target.value })}
              >
                <option value="">Select product...</option>
                {products.map((p) => (
                  <option key={p.Product_Id} value={p.Product_Id}>
                    {p.Product_Name} ({p.Category_Name})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="inv-batch">Batch No</label>
              <input
                id="inv-batch"
                className="input"
                required
                value={invForm.Batch_No}
                onChange={(e) => setInvForm({ ...invForm, Batch_No: e.target.value })}
                placeholder="B-001"
              />
            </div>
            <div className="field">
              <label htmlFor="inv-qty">Quantity</label>
              <input
                id="inv-qty"
                type="number"
                min="0"
                required
                className="input"
                value={invForm.Quantity}
                onChange={(e) => setInvForm({ ...invForm, Quantity: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="inv-price">Price (Rs)</label>
              <input
                id="inv-price"
                type="number"
                min="0"
                step="0.01"
                required
                className="input"
                value={invForm.Price}
                onChange={(e) => setInvForm({ ...invForm, Price: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="inv-exp">Expiry Date</label>
              <input
                id="inv-exp"
                type="date"
                required
                className="input"
                value={invForm.Expiry_Date}
                onChange={(e) => setInvForm({ ...invForm, Expiry_Date: e.target.value })}
              />
            </div>
          </form>
        </Modal>
      )}

      {/* Use / Deduct Stock Modal */}
      {deductOpen && (
        <Modal
          title="Use Stock"
          onClose={() => setDeductOpen(false)}
          footer={
            <>
              <button type="button" className="btn" onClick={() => setDeductOpen(false)}>
                Cancel
              </button>
              <button
                type="submit"
                form="deduct-form"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving ? 'Deducting...' : 'Deduct'}
              </button>
            </>
          }
        >
          <form id="deduct-form" noValidate onSubmit={handleDeduct} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {deductError && <div className="alert alert-error">{deductError}</div>}
            <div className="field">
              <label htmlFor="ded-prod">Product</label>
              <select
                id="ded-prod"
                className="select"
                required
                value={deductForm.Product_Id}
                onChange={(e) => setDeductForm({ ...deductForm, Product_Id: e.target.value })}
              >
                <option value="">Select product...</option>
                {products.map((p) => (
                  <option key={p.Product_Id} value={p.Product_Id}>
                    {p.Product_Name} ({p.Category_Name})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="ded-qty">Quantity Used</label>
              <input
                id="ded-qty"
                type="number"
                min="1"
                required
                className="input"
                value={deductForm.Deduct_Quantity}
                onChange={(e) => setDeductForm({ ...deductForm, Deduct_Quantity: e.target.value })}
              />
            </div>
          </form>
        </Modal>
      )}

      {/* Categories & Products Setup Modal */}
      {catalogOpen && (
        <Modal
          title="Categories & Products"
          wide
          onClose={() => setCatalogOpen(false)}
          footer={
            <button type="button" className="btn" onClick={() => setCatalogOpen(false)}>
              Done
            </button>
          }
        >
          {catalogError && <div className="alert alert-error">{catalogError}</div>}

          <form noValidate onSubmit={handleAddCategory} className="row-inline" style={{ alignItems: 'flex-end' }}>
            <div className="field spacer">
              <label htmlFor="cat-new">New Category</label>
              <input
                id="cat-new"
                className="input"
                placeholder="Linens, Food, Cleaning..."
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary">Add Category</button>
          </form>

          <hr className="divider" />

          <form noValidate onSubmit={handleAddProduct} className="form-grid" style={{ alignItems: 'end' }}>
            <div className="field">
              <label htmlFor="prod-cat">Category</label>
              <select
                id="prod-cat"
                className="select"
                value={prodForm.Category_Id}
                onChange={(e) => setProdForm({ ...prodForm, Category_Id: e.target.value })}
              >
                <option value="">Select category...</option>
                {categories.map((c) => (
                  <option key={c.Category_Id} value={c.Category_Id}>
                    {c.Category_Name}
                  </option>
                ))}
              </select>
            </div>
            <div className="row-inline" style={{ alignItems: 'flex-end' }}>
              <div className="field spacer">
                <label htmlFor="prod-new">New Product</label>
                <input
                  id="prod-new"
                  className="input"
                  placeholder="Bath Towel..."
                  value={prodForm.Product_Name}
                  onChange={(e) => setProdForm({ ...prodForm, Product_Name: e.target.value })}
                />
              </div>
              <button type="submit" className="btn btn-primary">Add</button>
            </div>
          </form>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                </tr>
              </thead>
              <tbody>
                {products.length === 0 ? (
                  <tr>
                    <td colSpan="2" className="empty-cell">No products yet.</td>
                  </tr>
                ) : (
                  products.map((p) => (
                    <tr key={p.Product_Id}>
                      <td className="font-medium">{p.Product_Name}</td>
                      <td className="text-muted">{p.Category_Name}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Modal>
      )}

      {deleteTarget && (
        <Modal
          title="Delete Inventory"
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
                onClick={handleDelete}
              >
                {saving ? 'Deleting...' : 'Delete'}
              </button>
            </>
          }
        >
          <p style={{ margin: 0 }}>
            Delete <strong>{deleteTarget.Product_Name}</strong> (Batch {deleteTarget.Batch_No})?
          </p>
        </Modal>
      )}
    </>
  );
}
