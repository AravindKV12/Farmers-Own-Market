import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PackageCheck,
  RefreshCw,
  MapPin,
  CreditCard,
  Loader2,
  Sprout,
  Receipt,
  CheckCircle2,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import { apiRequest, formatDateTime, formatINR } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import OrderStatusStepper from '../components/OrderStatusStepper';
import PaymentReceiptModal from '../components/PaymentReceiptModal';

export default function MyOrdersPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeReceipt, setActiveReceipt] = useState(null);
  const [loadingReceiptId, setLoadingReceiptId] = useState('');
  const [verifyingTxn, setVerifyingTxn] = useState('');
  const [utrInputs, setUtrInputs] = useState({});

  const fetchOrders = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await apiRequest('/orders/my');
      setOrders(data.orders || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleViewReceipt = async (order) => {
    if (!order.transaction_id) {
      showToast('No digital receipt available for this order.', 'info');
      return;
    }
    setLoadingReceiptId(order.transaction_id);
    try {
      const data = await apiRequest(`/payments/${order.transaction_id}/receipt`);
      setActiveReceipt(data.receipt);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoadingReceiptId('');
    }
  };

  const handleSubmitUtr = async (transactionId) => {
    const cleanUtr = String(utrInputs[transactionId] || '').replace(/\D/g, '');
    if (cleanUtr.length !== 12) {
      showToast('Enter a valid 12-digit UPI UTR reference number.', 'error');
      return;
    }
    setVerifyingTxn(transactionId);
    try {
      await apiRequest(`/payments/${transactionId}/submit-utr`, {
        method: 'POST',
        body: JSON.stringify({ utr: cleanUtr }),
      });
      await fetchOrders();
      showToast('UTR submitted! Awaiting Farmer/Admin confirmation.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setVerifyingTxn('');
    }
  };

  const handleCancelUnpaid = async (transactionId) => {
    setVerifyingTxn(transactionId);
    try {
      await apiRequest(`/payments/${transactionId}/verify`, {
        method: 'POST',
        body: JSON.stringify({ outcome: 'failed' }),
      });
      await fetchOrders();
      showToast('Unpaid order marked as failed and stock restored.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setVerifyingTxn('');
    }
  };

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <PackageCheck className="w-12 h-12 text-[#2D6A4F] mx-auto" />
        <h1 className="font-display text-2xl font-bold text-[#1B4332]">Sign in to view your orders</h1>
        <Link
          to="/login"
          className="inline-flex px-5 py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-semibold"
        >
          Go to Login
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B4332]">
            My Orders
          </h1>
          <p className="text-sm text-[#52796F] mt-1">
            Live harvest-to-doorstep tracking and verified payment receipts.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchOrders}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#DCD4C0] text-sm font-semibold text-[#1B4332] hover:bg-[#EFE9DA] transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Status
        </button>
      </div>

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-[#2D6A4F]">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm font-medium">Loading your order history...</span>
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white border border-[#E6E0D0] rounded-2xl p-12 text-center space-y-3">
          <Sprout className="w-10 h-10 text-[#52796F] mx-auto opacity-75" />
          <h2 className="font-display text-lg font-bold text-[#1B4332]">No orders yet</h2>
          <p className="text-sm text-[#52796F]">
            Once you buy produce from the marketplace, your order tracking will appear here.
          </p>
          <Link
            to="/"
            className="inline-flex px-5 py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-semibold"
          >
            Browse Produce
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const payStatus = order.payment_status || 'paid';
            const PayIcon =
              payStatus === 'paid' ? CheckCircle2 : payStatus === 'pending' ? Clock : AlertTriangle;
            const payBadgeClass =
              payStatus === 'paid'
                ? 'bg-[#D8F3DC] text-[#1B4332]'
                : payStatus === 'pending'
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-red-100 text-red-800';

            return (
              <div
                key={order.id}
                className="bg-white border border-[#E6E0D0] rounded-2xl p-5 sm:p-6 shadow-xs space-y-5"
              >
                {/* Top Meta */}
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F2ECE0] pb-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="font-bold text-base text-[#1B4332]">
                        Order #{order.id}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#D8F3DC] text-[#1B4332] text-xs font-bold">
                        {order.status}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold capitalize ${payBadgeClass}`}
                      >
                        <PayIcon className="w-3 h-3" />
                        Payment: {payStatus}
                      </span>
                      <span className="text-xs text-[#52796F]">
                        Placed {formatDateTime(order.created_at)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#52796F]">
                      <span className="inline-flex items-center gap-1">
                        <CreditCard className="w-3.5 h-3.5" />
                        {order.payment_label ||
                          `${order.payment_method}${order.upi_id ? ` (${order.upi_id})` : ''}`}
                      </span>
                      {order.transaction_id && (
                        <span className="font-mono text-[11px] bg-[#FAF7F0] px-2 py-0.5 rounded border border-[#E6E0D0]">
                          {order.transaction_id}
                        </span>
                      )}
                      {order.utr_number && (
                        <span className="font-mono text-[11px] bg-amber-50 text-amber-900 px-2 py-0.5 rounded border border-amber-200">
                          UTR: {order.utr_number}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {order.delivery_address}
                      </span>
                    </div>
                  </div>

                  <div className="text-right space-y-2">
                    <div>
                      <span className="text-xs text-[#52796F] block">Total</span>
                      <span className="text-xl font-bold text-[#1B4332]">
                        {formatINR(order.total_amount)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {payStatus === 'pending' &&
                        order.payment_method === 'UPI' &&
                        order.transaction_id && (
                          <button
                            type="button"
                            disabled={verifyingTxn === order.transaction_id}
                            onClick={() => handleCancelUnpaid(order.transaction_id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold cursor-pointer"
                          >
                            Cancel Unpaid
                          </button>
                        )}
                      {order.transaction_id && (
                        <button
                          type="button"
                          disabled={loadingReceiptId === order.transaction_id}
                          onClick={() => handleViewReceipt(order)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EFE9DA] hover:bg-[#E4DCC8] text-[#1B4332] text-xs font-semibold cursor-pointer"
                        >
                          {loadingReceiptId === order.transaction_id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Receipt className="w-3.5 h-3.5" />
                          )}
                          View Receipt
                        </button>
                      )}
                    </div>
                    {payStatus === 'pending' &&
                      order.payment_method === 'UPI' &&
                      order.transaction_id &&
                      !order.utr_number && (
                        <div className="flex items-center gap-1.5 pt-1">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={12}
                            value={utrInputs[order.transaction_id] || ''}
                            onChange={(e) =>
                              setUtrInputs((prev) => ({
                                ...prev,
                                [order.transaction_id]: e.target.value.replace(/\D/g, '').slice(0, 12),
                              }))
                            }
                            placeholder="12-digit UTR"
                            className="w-32 rounded-lg border border-[#DCD4C0] bg-[#FAF7F0] px-2 py-1 text-xs font-mono"
                          />
                          <button
                            type="button"
                            disabled={verifyingTxn === order.transaction_id}
                            onClick={() => handleSubmitUtr(order.transaction_id)}
                            className="px-2.5 py-1 rounded-lg bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs font-semibold cursor-pointer"
                          >
                            Submit UTR
                          </button>
                        </div>
                      )}
                  </div>
                </div>

                {/* 4-Step Visual Progress Bar */}
                <OrderStatusStepper status={order.status} />

                {/* Itemized List */}
                <div className="bg-[#FAF7F0] rounded-xl p-4 space-y-2">
                  {order.items?.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between text-sm gap-2"
                    >
                      <div>
                        <span className="font-semibold text-[#1B4332]">{item.product_name}</span>
                        <span className="text-xs text-[#52796F] ml-2">
                          from {item.farm_name || item.farmer_name}
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-xs text-[#52796F] mr-3">
                          {item.quantity_kg} kg × {formatINR(item.price_per_kg)}
                        </span>
                        <span className="font-semibold text-[#1B4332]">
                          {formatINR(item.quantity_kg * item.price_per_kg)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <PaymentReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </div>
  );
}
