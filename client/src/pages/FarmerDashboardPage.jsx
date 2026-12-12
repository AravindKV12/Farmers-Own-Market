import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Pencil,
  Trash2,
  Leaf,
  Tractor,
  Package,
  BadgeCheck,
  Clock,
  X,
  Loader2,
  Upload,
  Image as ImageIcon,
} from 'lucide-react';
import { apiRequest, formatDate, formatINR, notifyCatalogUpdated } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ProduceImage from '../components/ProduceImage';

const CATEGORIES = ['Vegetables', 'Fruits', 'Grains', 'Dairy'];
const ORDER_STATUSES = ['Order Placed', 'Packed', 'Out for Delivery', 'Delivered'];

const EMPTY_FORM = {
  name: '',
  category: 'Vegetables',
  price_per_kg: '',
  stock_kg: '',
  harvest_date: new Date().toISOString().slice(0, 10),
  is_organic: true,
  image_url: '',
  description: '',
};

export default function FarmerDashboardPage({ onProductsChanged }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [verifyingTxn, setVerifyingTxn] = useState('');

  const loadDashboard = useCallback(async () => {
    if (!user || user.role !== 'farmer') return;
    setLoading(true);
    try {
      const [prodRes, ordRes] = await Promise.all([
        apiRequest(`/products?farmerId=${user.id}`),
        apiRequest('/orders/farmer'),
      ]);
      setProducts(prodRes.products || []);
      setOrders(ordRes.orders || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (!user || user.role !== 'farmer') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <Tractor className="w-12 h-12 text-[#2D6A4F] mx-auto" />
        <h1 className="font-display text-2xl font-bold text-[#1B4332]">
          Farmer Access Required
        </h1>
        <p className="text-sm text-[#52796F]">
          Use the 1-Click Farmer Demo login to manage crops and fulfill incoming orders.
        </p>
        <Link
          to="/login"
          className="inline-flex px-5 py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-semibold"
        >
          Go to Login
        </Link>
      </div>
    );
  }

  const openAddModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditingId(product.id);
    setForm({
      name: product.name,
      category: product.category,
      price_per_kg: String(product.price_per_kg),
      stock_kg: String(product.stock_kg),
      harvest_date: product.harvest_date,
      is_organic: product.is_organic === 1,
      image_url: product.image_url || '',
      description: product.description || '',
    });
    setModalOpen(true);
  };

  const handleImageFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (JPG, PNG, WEBP, GIF).', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Image file must be 5 MB or smaller.', 'error');
      return;
    }

    setUploadingImage(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await apiRequest('/products/upload-image', {
          method: 'POST',
          body: JSON.stringify({ dataUrl: reader.result }),
        });
        setForm((prev) => ({ ...prev, image_url: res.image_url }));
        showToast('Crop picture uploaded!');
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setUploadingImage(false);
      }
    };
    reader.onerror = () => {
      setUploadingImage(false);
      showToast('Could not read the selected image file.', 'error');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCrop = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        price_per_kg: Number(form.price_per_kg),
        stock_kg: Number(form.stock_kg),
      };

      if (editingId) {
        const res = await apiRequest(`/products/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setProducts((prev) => prev.map((p) => (p.id === editingId ? res.product : p)));
        showToast('Crop updated successfully.');
      } else {
        const res = await apiRequest('/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setProducts((prev) => [res.product, ...prev]);
        showToast('New crop listed! Now live on Customer Marketplace.');
      }
      notifyCatalogUpdated();
      if (onProductsChanged) onProductsChanged();
      setModalOpen(false);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCrop = async (product) => {
    if (!window.confirm(`Remove "${product.name}" from your listings?`)) return;
    try {
      await apiRequest(`/products/${product.id}`, { method: 'DELETE' });
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      notifyCatalogUpdated();
      if (onProductsChanged) onProductsChanged();
      showToast(`${product.name} removed.`, 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleStatusChange = async (orderId, nextStatus) => {
    setUpdatingOrderId(orderId);
    try {
      const res = await apiRequest(`/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: res.order.status } : o))
      );
      showToast(`Order #${orderId} updated to "${nextStatus}".`);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleVerifyOrderPayment = async (transactionId, outcome) => {
    setVerifyingTxn(transactionId);
    try {
      await apiRequest(`/payments/${transactionId}/verify`, {
        method: 'POST',
        body: JSON.stringify({ outcome }),
      });
      await loadDashboard();
      showToast(
        outcome === 'success'
          ? 'Payment confirmed as Paid!'
          : 'Unpaid order marked as Failed and stock restored.',
        outcome === 'success' ? 'success' : 'info'
      );
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setVerifyingTxn('');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B4332]">
              {user.farm_name || 'Farmer Dashboard'}
            </h1>
            {user.verified ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#D8F3DC] text-[#1B4332]">
                <BadgeCheck className="w-3.5 h-3.5" />
                Verified Farm
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                <Clock className="w-3.5 h-3.5" />
                Pending Admin Verification
              </span>
            )}
          </div>
          <p className="text-sm text-[#52796F] mt-1">
            Manage your fresh harvest listings and update incoming customer deliveries.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add New Crop
        </button>
      </div>

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-[#2D6A4F]">
          <Loader2 className="w-6 h-6 animate-spin" />
          <span className="text-sm font-medium">Loading your farm inventory & orders...</span>
        </div>
      ) : (
        <>
          {/* Crops Inventory Table */}
          <section className="bg-white border border-[#E6E0D0] rounded-2xl overflow-hidden shadow-xs">
            <div className="px-6 py-4 border-b border-[#E6E0D0] flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#1B4332]">
                My Listed Crops ({products.length})
              </h2>
            </div>

            {products.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#52796F]">
                You have not listed any crops yet. Click &ldquo;Add New Crop&rdquo; to get started.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#FAF7F0] text-xs uppercase tracking-wider text-[#52796F]">
                    <tr>
                      <th className="px-6 py-3 font-bold">Produce</th>
                      <th className="px-4 py-3 font-bold">Category</th>
                      <th className="px-4 py-3 font-bold">Price / kg</th>
                      <th className="px-4 py-3 font-bold">Stock</th>
                      <th className="px-4 py-3 font-bold">Harvest Date</th>
                      <th className="px-6 py-3 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2ECE0]">
                    {products.map((product) => (
                      <tr key={product.id} className="hover:bg-[#FAF7F0]/60 transition-colors">
                        <td className="px-6 py-3.5">
                          <div className="flex items-center gap-3">
                            <ProduceImage
                              src={product.image_url}
                              alt={product.name}
                              category={product.category}
                              className="w-11 h-11 rounded-lg object-cover shrink-0"
                            />
                            <div>
                              <div className="font-semibold text-[#1B4332] flex items-center gap-1.5">
                                {product.name}
                                {product.is_organic === 1 && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#D8F3DC] text-[#1B4332] text-[10px] font-bold">
                                    <Leaf className="w-2.5 h-2.5" />
                                    Organic
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-[#344E41]">{product.category}</td>
                        <td className="px-4 py-3.5 font-semibold text-[#1B4332]">
                          {formatINR(product.price_per_kg)}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`font-semibold ${
                              product.stock_kg <= 5 ? 'text-amber-700' : 'text-[#2D6A4F]'
                            }`}
                          >
                            {product.stock_kg} kg
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-[#52796F]">
                          {formatDate(product.harvest_date)}
                        </td>
                        <td className="px-6 py-3.5 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EFE9DA] hover:bg-[#E4DCC8] text-[#1B4332] text-xs font-semibold cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCrop(product)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Incoming Orders Table */}
          <section className="bg-white border border-[#E6E0D0] rounded-2xl overflow-hidden shadow-xs">
            <div className="px-6 py-4 border-b border-[#E6E0D0] flex items-center gap-2">
              <Package className="w-5 h-5 text-[#2D6A4F]" />
              <h2 className="font-display text-lg font-bold text-[#1B4332]">
                Incoming Customer Orders ({orders.length})
              </h2>
            </div>

            {orders.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#52796F]">
                No incoming orders yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#FAF7F0] text-xs uppercase tracking-wider text-[#52796F]">
                    <tr>
                      <th className="px-6 py-3 font-bold">Order</th>
                      <th className="px-4 py-3 font-bold">Customer & Address</th>
                      <th className="px-4 py-3 font-bold">Items</th>
                      <th className="px-4 py-3 font-bold">Total</th>
                      <th className="px-6 py-3 font-bold">Delivery Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2ECE0]">
                    {orders.map((order) => (
                      <tr key={order.id} className="hover:bg-[#FAF7F0]/60 transition-colors">
                        <td className="px-6 py-4 align-top">
                          <div className="font-bold text-[#1B4332]">#{order.id}</div>
                          <div className="text-xs text-[#52796F]">
                            {formatDate(order.created_at)}
                          </div>
                          <div className="flex flex-wrap gap-1 mt-1">
                            <span className="inline-block px-2 py-0.5 rounded bg-[#EFE9DA] text-[11px] font-semibold text-[#1B4332]">
                              {order.payment_method}
                            </span>
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold capitalize ${
                                order.payment_status === 'paid'
                                  ? 'bg-[#D8F3DC] text-[#1B4332]'
                                  : order.payment_status === 'failed'
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {order.payment_status || 'paid'}
                            </span>
                          </div>
                          {order.utr_number && (
                            <div className="mt-1 text-[11px] font-mono text-[#1B4332]">
                              UTR: {order.utr_number}
                            </div>
                          )}
                          {order.payment_status === 'pending' &&
                            order.payment_method === 'UPI' &&
                            order.transaction_id && (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  disabled={verifyingTxn === order.transaction_id}
                                  onClick={() => handleVerifyOrderPayment(order.transaction_id, 'success')}
                                  className="px-2 py-1 rounded-lg bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  Confirm Paid
                                </button>
                                <button
                                  type="button"
                                  disabled={verifyingTxn === order.transaction_id}
                                  onClick={() => handleVerifyOrderPayment(order.transaction_id, 'failed')}
                                  className="px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-semibold cursor-pointer"
                                >
                                  Not Paid
                                </button>
                              </div>
                            )}
                        </td>
                        <td className="px-4 py-4 align-top max-w-xs">
                          <div className="font-semibold text-[#1B4332]">
                            {order.customer_name}
                          </div>
                          <div className="text-xs text-[#52796F] mt-0.5">
                            {order.delivery_address}
                          </div>
                        </td>
                        <td className="px-4 py-4 align-top">
                          <ul className="space-y-1 text-xs text-[#344E41]">
                            {order.items?.map((item) => (
                              <li key={item.id}>
                                <span className="font-semibold">{item.product_name}</span> —{' '}
                                {item.quantity_kg} kg
                              </li>
                            ))}
                          </ul>
                        </td>
                        <td className="px-4 py-4 align-top font-bold text-[#1B4332]">
                          {formatINR(order.total_amount)}
                        </td>
                        <td className="px-6 py-4 align-top">
                          <select
                            value={order.status}
                            disabled={updatingOrderId === order.id}
                            onChange={(e) => handleStatusChange(order.id, e.target.value)}
                            className="rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] px-3 py-2 text-xs font-semibold text-[#1B4332] focus:outline-none focus:border-[#2D6A4F] cursor-pointer"
                            aria-label={`Order #${order.id} status`}
                          >
                            {ORDER_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* Add / Edit Crop Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="bg-white border border-[#E6E0D0] rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl animate-fade-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#1B4332] text-white flex items-center justify-between shrink-0">
              <h2 className="font-display text-lg font-bold">
                {editingId ? 'Edit Crop Listing' : 'Add Fresh Produce'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCrop} className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#344E41] mb-1">
                    Crop Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Organic Okra"
                    className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] px-3 py-2 text-sm focus:outline-none focus:border-[#2D6A4F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#344E41] mb-1">
                    Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] px-3 py-2 text-sm focus:outline-none focus:border-[#2D6A4F]"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#344E41] mb-1">
                    Price (₹/kg) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    required
                    value={form.price_per_kg}
                    onChange={(e) => setForm({ ...form, price_per_kg: e.target.value })}
                    placeholder="60"
                    className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] px-3 py-2 text-sm focus:outline-none focus:border-[#2D6A4F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#344E41] mb-1">
                    Stock (kg) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    required
                    value={form.stock_kg}
                    onChange={(e) => setForm({ ...form, stock_kg: e.target.value })}
                    placeholder="40"
                    className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] px-3 py-2 text-sm focus:outline-none focus:border-[#2D6A4F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#344E41] mb-1">
                    Harvest Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.harvest_date}
                    onChange={(e) => setForm({ ...form, harvest_date: e.target.value })}
                    className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] px-3 py-2 text-sm focus:outline-none focus:border-[#2D6A4F]"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-semibold text-[#344E41]">
                  Crop Picture (Upload Photo or Paste URL)
                </label>

                <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                  {/* Live Image Preview */}
                  <div className="w-24 h-24 rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] overflow-hidden shrink-0 flex items-center justify-center">
                    {form.image_url ? (
                      <ProduceImage
                        src={form.image_url}
                        alt={form.name || 'Crop preview'}
                        category={form.category}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="w-7 h-7 text-[#8C9990]" />
                    )}
                  </div>

                  <div className="flex-1 w-full space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#D8F3DC] hover:bg-[#B7E4C7] text-[#1B4332] text-xs font-semibold cursor-pointer transition-colors">
                        {uploadingImage ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Upload className="w-4 h-4" />
                        )}
                        {uploadingImage ? 'Uploading...' : 'Choose Crop Photo'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          disabled={uploadingImage}
                          onChange={handleImageFileChange}
                          className="hidden"
                        />
                      </label>

                      {form.image_url && (
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, image_url: '' })}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 cursor-pointer"
                        >
                          Remove Photo
                        </button>
                      )}
                    </div>

                    <input
                      type="text"
                      value={form.image_url}
                      onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                      placeholder="Or paste image URL (https://...)"
                      className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] px-3 py-2 text-xs focus:outline-none focus:border-[#2D6A4F]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#344E41] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Freshly picked, chemical-free produce..."
                  className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] px-3 py-2 text-sm focus:outline-none focus:border-[#2D6A4F]"
                />
              </div>

              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.is_organic}
                  onChange={(e) => setForm({ ...form, is_organic: e.target.checked })}
                  className="w-4 h-4 rounded accent-[#1B4332]"
                />
                <span className="text-sm font-medium text-[#1B4332] inline-flex items-center gap-1">
                  <Leaf className="w-4 h-4 text-[#2D6A4F]" />
                  Certified / Naturally Grown Organic
                </span>
              </label>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#DCD4C0] text-sm font-semibold text-[#52796F] hover:bg-[#FAF7F0] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingImage}
                  className="px-5 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingId ? 'Save Changes' : 'Publish Crop'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
