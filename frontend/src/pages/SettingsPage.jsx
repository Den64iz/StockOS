import { useCallback, useEffect, useState } from 'react';
import {
  Settings,
  Plus,
  Trash2,
  Check,
  X,
  Store,
  Info,
  Database,
  Package,
  ShoppingCart,
} from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from '../components/ToastProvider';
import ConfirmDialog from '../components/ConfirmDialog';

export default function SettingsPage() {
  const { showToast } = useToast();

  // Shops
  const [shops, setShops] = useState([]);
  const [loadingShops, setLoadingShops] = useState(true);
  const [newShopName, setNewShopName] = useState('');
  const [addingShop, setAddingShop] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // App info counts
  const [counts, setCounts] = useState({ products: 0, sales: 0, shops: 0 });

  // Fetch shops
  const fetchShops = useCallback(async () => {
    setLoadingShops(true);
    try {
      const data = await api('/shops');
      setShops(data);
    } catch (err) {
      showToast(err.message || 'Failed to fetch shops', 'error');
    } finally {
      setLoadingShops(false);
    }
  }, [showToast]);

  // Fetch counts
  const fetchCounts = useCallback(async () => {
    try {
      const [productStats, salesData, shopsData] = await Promise.all([
        api('/products/stats').catch(() => ({ total: 0 })),
        api('/sales?limit=1').catch(() => ({ total: 0 })),
        api('/shops').catch(() => []),
      ]);
      setCounts({
        products: productStats.total || 0,
        sales: salesData.total || 0,
        shops: Array.isArray(shopsData) ? shopsData.length : 0,
      });
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    fetchShops();
    fetchCounts();
  }, [fetchShops, fetchCounts]);

  // Add shop
  const handleAddShop = async () => {
    const name = newShopName.trim();
    if (!name) {
      showToast('Please enter a shop name', 'warning');
      return;
    }
    setAddingShop(true);
    try {
      await api('/shops', { method: 'POST', body: { name } });
      setNewShopName('');
      showToast('Shop added', 'success');
      fetchShops();
      fetchCounts();
    } catch (err) {
      showToast(err.message || 'Failed to add shop', 'error');
    } finally {
      setAddingShop(false);
    }
  };

  const handleAddKeyDown = (e) => {
    if (e.key === 'Enter') handleAddShop();
  };

  // Edit shop
  const startEditing = (shop) => {
    setEditingId(shop.id);
    setEditingName(shop.name);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditingName('');
  };

  const saveEdit = async () => {
    const name = editingName.trim();
    if (!name) {
      showToast('Shop name cannot be empty', 'warning');
      return;
    }
    setSavingEdit(true);
    try {
      await api(`/shops/${editingId}`, { method: 'PUT', body: { name } });
      showToast('Shop updated', 'success');
      setEditingId(null);
      setEditingName('');
      fetchShops();
    } catch (err) {
      showToast(err.message || 'Failed to update shop', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleEditKeyDown = (e) => {
    if (e.key === 'Enter') saveEdit();
    if (e.key === 'Escape') cancelEditing();
  };

  // Delete shop
  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api(`/shops/${deleteTarget.id}`, { method: 'DELETE' });
      showToast('Shop deleted', 'success');
      setDeleteTarget(null);
      fetchShops();
      fetchCounts();
    } catch (err) {
      showToast(err.message || 'Cannot delete shop with existing sales', 'error');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Settings size={24} className="text-accent" />
        <h1 className="text-xl font-bold text-text">Settings</h1>
      </div>

      {/* Shops Management */}
      <div className="bg-surface border border-border rounded-xl">
        <div className="px-5 py-4 border-b border-border flex items-center gap-2">
          <Store size={18} className="text-accent" />
          <h2 className="text-sm font-bold text-text">Shops Management</h2>
        </div>

        <div className="p-5 space-y-3">
          {loadingShops ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 bg-surface2 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : shops.length === 0 ? (
            <div className="py-6 text-center">
              <Store size={32} className="text-text3 mx-auto mb-2" />
              <p className="text-text3 text-sm">No shops yet. Add one below.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {shops.map((shop) => (
                <div
                  key={shop.id}
                  className="flex items-center gap-3 px-4 py-3 bg-surface2 rounded-lg group"
                >
                  {editingId === shop.id ? (
                    <>
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onKeyDown={handleEditKeyDown}
                        autoFocus
                        className="flex-1 px-3 py-1.5 rounded-lg bg-surface border border-accent/50 text-text text-sm focus:outline-none"
                      />
                      <button
                        onClick={saveEdit}
                        disabled={savingEdit}
                        className="p-1.5 rounded-lg text-accent2 hover:bg-accent2/10 transition-colors"
                        title="Save"
                      >
                        <Check size={16} />
                      </button>
                      <button
                        onClick={cancelEditing}
                        className="p-1.5 rounded-lg text-text3 hover:bg-surface3 transition-colors"
                        title="Cancel"
                      >
                        <X size={16} />
                      </button>
                    </>
                  ) : (
                    <>
                      <span
                        onClick={() => startEditing(shop)}
                        className="flex-1 text-sm text-text cursor-pointer hover:text-accent transition-colors"
                        title="Click to edit"
                      >
                        {shop.name}
                      </span>
                      <button
                        onClick={() => setDeleteTarget(shop)}
                        className="p-1.5 rounded-lg text-text3 opacity-0 group-hover:opacity-100 hover:text-accent3 hover:bg-accent3/10 transition-all"
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Add shop */}
          <div className="flex gap-2 pt-2 border-t border-border">
            <input
              type="text"
              value={newShopName}
              onChange={(e) => setNewShopName(e.target.value)}
              onKeyDown={handleAddKeyDown}
              placeholder="New shop name..."
              className="flex-1 px-3 py-2 rounded-lg bg-surface2 border border-border text-text text-sm placeholder:text-text3 focus:outline-none focus:border-accent/50"
            />
            <button
              onClick={handleAddShop}
              disabled={addingShop || !newShopName.trim()}
              className="px-4 py-2 rounded-lg bg-accent text-black text-sm font-medium hover:bg-accent/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
            >
              <Plus size={16} />
              Add Shop
            </button>
          </div>
        </div>
      </div>

      {/* App Info */}
      <div className="bg-surface border border-border rounded-xl">
        <div className="px-5 py-4 border-b border-border flex items-center gap-2">
          <Info size={18} className="text-accent" />
          <h2 className="text-sm font-bold text-text">App Info</h2>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between py-2">
                <span className="text-sm text-text2">App Name</span>
                <span className="text-sm text-text font-medium">StockOS v1.0.0</span>
              </div>
              <div className="flex items-center justify-between py-2 border-t border-border">
                <span className="text-sm text-text2 flex items-center gap-2">
                  <Database size={14} className="text-text3" />
                  Database
                </span>
                <span className="text-sm text-text font-mono">stockos.db (local SQLite)</span>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between py-2">
                <span className="text-sm text-text2 flex items-center gap-2">
                  <Package size={14} className="text-text3" />
                  Total Products
                </span>
                <span className="text-sm text-accent font-mono font-medium">{counts.products}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-t border-border">
                <span className="text-sm text-text2 flex items-center gap-2">
                  <ShoppingCart size={14} className="text-text3" />
                  Total Sales
                </span>
                <span className="text-sm text-accent2 font-mono font-medium">{counts.sales}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-t border-border">
                <span className="text-sm text-text2 flex items-center gap-2">
                  <Store size={14} className="text-text3" />
                  Total Shops
                </span>
                <span className="text-sm text-text font-mono font-medium">{counts.shops}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Delete dialog */}
      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete Shop"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This cannot be undone. Shops with existing sales cannot be deleted.`}
        confirmText={deleting ? 'Deleting...' : 'Delete Shop'}
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
