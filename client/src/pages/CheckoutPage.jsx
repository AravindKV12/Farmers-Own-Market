import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  MapPin,
  CreditCard,
  Smartphone,
  Banknote,
  Plus,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Loader2,
  Lock,
  ArrowRight,
  Receipt,
  RefreshCw,
  ShoppingBag,
} from 'lucide-react';
import { apiRequest, formatDate, formatTime, formatINR, notifyCatalogUpdated } from '../api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import ProduceImage from '../components/ProduceImage';
import PaymentMethodForm from '../components/PaymentMethodForm';
import PaymentReceiptModal from '../components/PaymentReceiptModal';
import UpiPaymentPanel from '../components/UpiPaymentPanel';

export default function CheckoutPage({ onOrderSuccess }) {
  const { user } = useAuth();
  const { items, totalAmount, clearCart } = useCart();
  const { showToast } = useToast();

  const [savedMethods, setSavedMethods] = useState([]);
  const [loadingMethods, setLoadingMethods] = useState(true);

  const [deliveryAddress, setDeliveryAddress] = useState(
    '42, 12th Main Road, HAL 2nd Stage, Indiranagar, Bengaluru 560038'
  );
  // selectionMode: 'saved' | 'new' | 'COD'
  const [selectionMode, setSelectionMode] = useState('saved');
  const [selectedMethodId, setSelectedMethodId] = useState(null);
  const [newMethodPayload, setNewMethodPayload] = useState(null);
  const [saveNewMethod, setSaveNewMethod] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);

  // Sandbox simulation mode for easy testing of Success / Pending / Failure
  const [simulationMode, setSimulationMode] = useState('auto');

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [verifying, setVerifying] = useState(false);

  // Result state after processing payment
  const [paymentResult, setPaymentResult] = useState(null);
  const [activeReceipt, setActiveReceipt] = useState(null);

  const loadSavedMethods = useCallback(async () => {
    if (!user) {
      setLoadingMethods(false);
      return;
    }
    setLoadingMethods(true);
    try {
      const data = await apiRequest('/payments/methods');
      const list = data.methods || [];
      setSavedMethods(list);
      if (list.length > 0) {
        const defaultMethod = list.find((m) => m.is_default === 1) || list[0];
        setSelectedMethodId(defaultMethod.id);
        setSelectionMode('saved');
      } else {
        setSelectionMode('new');
        setShowAddForm(true);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoadingMethods(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    loadSavedMethods();
  }, [loadSavedMethods]);

  const selectedSavedMethod = savedMethods.find((m) => m.id === selectedMethodId) || null;

  const getActiveMethodSummary = () => {
    if (selectionMode === 'COD') {
      return { type: 'COD', label: 'Cash on Delivery' };
    }
    if (selectionMode === 'saved' && selectedSavedMethod) {
      return {
        type: selectedSavedMethod.method_type,
        label: selectedSavedMethod.masked_identifier,
      };
    }
    if (selectionMode === 'new' && newMethodPayload) {
      const label =
        newMethodPayload.method_type === 'UPI'
          ? newMethodPayload.upi_id
          : `${newMethodPayload.method_type === 'DEBIT_CARD' ? 'Debit' : 'Credit'} Card •••• ${newMethodPayload.card_number.slice(-4)}`;
      return { type: newMethodPayload.method_type, label };
    }
    return null;
  };

  const handleOpenConfirmation = () => {
    if (!deliveryAddress.trim()) {
      showToast('Please enter a delivery address.', 'error');
      return;
    }
    const summary = getActiveMethodSummary();
    if (!summary) {
      showToast('Please select a payment method or enter your payment details.', 'error');
      return;
    }
    setConfirmOpen(true);
  };

  const handleNewMethodPrepared = async (payload) => {
    if (saveNewMethod) {
      const res = await apiRequest('/payments/methods', {
        method: 'POST',
        body: JSON.stringify({ ...payload, is_default: true }),
      });
      await loadSavedMethods();
      setSelectedMethodId(res.method.id);
      setSelectionMode('saved');
      setShowAddForm(false);
      setNewMethodPayload(null);
      showToast(`Saved ${res.method.masked_identifier}. Ready to confirm payment.`);
    } else {
      setNewMethodPayload(payload);
      setSelectionMode('new');
      setShowAddForm(false);
      showToast('Payment details validated for one-time checkout.');
    }
  };

  const handleProcessConfirmedPayment = async () => {
    const summary = getActiveMethodSummary();
    if (!summary) return;

    setProcessing(true);
    try {
      const body = {
        items: items.map((item) => ({
          product_id: item.id,
          quantity_kg: item.quantity,
        })),
        delivery_address: deliveryAddress.trim(),
        payment_method: summary.type,
        payment_method_id: selectionMode === 'saved' ? selectedMethodId : undefined,
        new_payment: selectionMode === 'new' ? newMethodPayload : undefined,
        save_method: false,
        confirmed: true,
        simulation_mode: simulationMode,
      };

      const data = await apiRequest('/payments/checkout', {
        method: 'POST',
        body: JSON.stringify(body),
      });

      setConfirmOpen(false);
      setNewMethodPayload(null);
      clearCart();
      notifyCatalogUpdated();
      if (onOrderSuccess) onOrderSuccess();

      setPaymentResult({
        status: data.payment.status,
        payment: data.payment,
        receipt: data.receipt,
        upiUri: data.upi_uri || '',
        orders: data.orders || [],
      });

      if (data.payment.status === 'success') {
        showToast('Payment successful! Receipt generated.');
      } else if (data.payment.method_type === 'UPI') {
        showToast('Redirected to UPI payment screen. Scan QR or open your UPI app.', 'info');
      } else {
        showToast('Payment is pending verification.', 'info');
      }
    } catch (err) {
      setConfirmOpen(false);
      if (err.data?.payment) {
        setPaymentResult({
          status: 'failed',
          payment: err.data.payment,
          receipt: err.data.receipt,
          orders: [],
        });
        showToast(err.message, 'error');
      } else {
        showToast(err.message, 'error');
      }
    } finally {
      setProcessing(false);
    }
  };

  const handleVerifyPending = async (outcome = 'success') => {
    if (!paymentResult?.payment?.transaction_id) return;
    setVerifying(true);
    try {
      const data = await apiRequest(`/payments/${paymentResult.payment.transaction_id}/verify`, {
        method: 'POST',
        body: JSON.stringify({ outcome }),
      });
      setPaymentResult((prev) => ({
        ...prev,
        status: data.payment.status,
        payment: data.payment,
        receipt: data.receipt,
      }));
      if (data.payment.status === 'success') {
        showToast('Payment verified and confirmed!');
      } else {
        showToast('Payment marked as failed.', 'error');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setVerifying(false);
    }
  };

  const handleSubmitUtr = async (utr) => {
    if (!paymentResult?.payment?.transaction_id) return;
    setVerifying(true);
    try {
      const data = await apiRequest(
        `/payments/${paymentResult.payment.transaction_id}/submit-utr`,
        {
          method: 'POST',
          body: JSON.stringify({ utr }),
        }
      );
      setPaymentResult((prev) => ({
        ...prev,
        status: data.payment.status,
        payment: data.payment,
        receipt: data.receipt,
      }));
      showToast('UTR submitted! Pending Farmer/Admin confirmation.', 'info');
    } finally {
      setVerifying(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <Lock className="w-12 h-12 text-[#2D6A4F] mx-auto" />
        <h1 className="font-display text-2xl font-bold text-[#1B4332]">
          Sign in to complete checkout
        </h1>
        <p className="text-sm text-[#52796F]">
          Your harvest basket is saved. Sign in or use 1-Click Demo Login to pay securely.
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

  // Show payment status & receipt view after gateway processing
  if (paymentResult) {
    const { status, payment, receipt, upiUri, orders } = paymentResult;
    const isSuccess = status === 'success';
    const isPending = status === 'pending';

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div
          className={`rounded-3xl border p-6 sm:p-8 shadow-sm space-y-6 ${
            isSuccess
              ? 'bg-white border-[#B7E4C7]'
              : isPending
                ? 'bg-white border-amber-200'
                : 'bg-white border-red-200'
          }`}
        >
          <div className="flex items-start gap-4">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                isSuccess
                  ? 'bg-[#D8F3DC] text-[#1B4332]'
                  : isPending
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-red-100 text-red-700'
              }`}
            >
              {isSuccess ? (
                <CheckCircle2 className="w-6 h-6" />
              ) : isPending ? (
                <Clock className="w-6 h-6" />
              ) : (
                <AlertTriangle className="w-6 h-6" />
              )}
            </div>

            <div className="space-y-1 flex-1">
              <span
                className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider ${
                  isSuccess
                    ? 'bg-[#D8F3DC] text-[#1B4332]'
                    : isPending
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-red-100 text-red-800'
                }`}
              >
                Payment {status}
              </span>
              <h1 className="font-display text-2xl font-bold text-[#1B4332]">
                {isSuccess
                  ? 'Thank you! Your farm payment is confirmed.'
                  : isPending
                    ? payment.method_type === 'COD'
                      ? 'Order placed with Cash on Delivery'
                      : 'Payment is awaiting bank / UPI confirmation'
                    : 'Payment could not be completed'}
              </h1>
              <p className="text-sm text-[#52796F]">
                {isSuccess
                  ? 'Your order has been routed directly to the farmer(s) with zero middleman fees.'
                  : isPending
                    ? payment.method_type === 'COD'
                      ? 'Please keep cash or UPI ready when your fresh harvest arrives.'
                      : 'Complete the sandbox verification below to simulate your UPI app / 3DS approval.'
                    : payment.failure_reason || 'Your card or UPI payment was declined. Your basket is still saved.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 bg-[#FAF7F0] border border-[#E6E0D0] rounded-2xl p-4 text-xs">
            <div>
              <span className="text-[#52796F] block">Transaction ID</span>
              <span className="font-mono font-bold text-[#1B4332]">{payment.transaction_id}</span>
            </div>
            <div>
              <span className="text-[#52796F] block">Gateway Reference</span>
              <span className="font-mono font-semibold text-[#344E41]">
                {payment.gateway_reference}
              </span>
            </div>
            <div>
              <span className="text-[#52796F] block">Payment Date</span>
              <span className="font-semibold text-[#1B4332]">
                {formatDate(receipt?.issued_at || payment.created_at) || 'Just now'}
              </span>
            </div>
            <div>
              <span className="text-[#52796F] block">Payment Time</span>
              <span className="font-semibold text-[#1B4332]">
                {formatTime(receipt?.issued_at || payment.created_at) || 'Just now'}
              </span>
            </div>
            <div>
              <span className="text-[#52796F] block">Payment Method</span>
              <span className="font-semibold text-[#1B4332]">{payment.masked_identifier}</span>
            </div>
            {payment.utr_number && (
              <div>
                <span className="text-[#52796F] block">UPI UTR Reference</span>
                <span className="font-mono font-bold text-[#1B4332]">{payment.utr_number}</span>
              </div>
            )}
            <div>
              <span className="text-[#52796F] block">Total Amount</span>
              <span className="font-bold text-sm text-[#1B4332]">{formatINR(payment.amount)}</span>
            </div>
            {receipt?.order_ids?.length > 0 && (
              <div>
                <span className="text-[#52796F] block">Order ID(s)</span>
                <span className="font-semibold text-[#1B4332]">
                  {receipt.order_ids.map((id) => `#${id}`).join(', ')}
                </span>
              </div>
            )}
            <div>
              <span className="text-[#52796F] block">Customer</span>
              <span className="font-semibold text-[#1B4332]">
                {receipt?.customer_name || user?.name}
              </span>
            </div>
            {receipt?.delivery_address && (
              <div className="sm:col-span-2 lg:col-span-3 pt-2 border-t border-[#E6E0D0]">
                <span className="text-[#52796F] block">Delivery Address</span>
                <span className="font-medium text-[#344E41]">{receipt.delivery_address}</span>
              </div>
            )}
          </div>

          {receipt?.items?.length > 0 && (
            <div className="border border-[#E6E0D0] rounded-2xl overflow-hidden text-xs sm:text-sm">
              <div className="px-4 py-2.5 bg-[#FAF7F0] border-b border-[#E6E0D0] font-bold text-xs uppercase tracking-wider text-[#52796F]">
                Ordered Items &amp; Full Price Breakdown
              </div>
              <div className="divide-y divide-[#F2ECE0]">
                {receipt.items.map((it, idx) => {
                  const fullItemPrice = it.line_total ?? it.quantity_kg * it.price_per_kg;
                  return (
                    <div
                      key={`${it.product_name}-${idx}`}
                      className="px-4 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-semibold text-[#1B4332]">{it.product_name}</span>
                        {(it.farm_name || it.farmer_name) && (
                          <span className="text-xs text-[#52796F] ml-2">
                            ({it.farm_name || it.farmer_name})
                          </span>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-xs text-[#52796F] mr-3">
                          {it.quantity_kg} kg × {formatINR(it.price_per_kg)}/kg
                        </span>
                        <span className="font-bold text-[#1B4332]">
                          {formatINR(fullItemPrice)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {isPending && payment.method_type === 'UPI' && (
            <UpiPaymentPanel
              payment={payment}
              upiUri={upiUri}
              verifying={verifying}
              onSubmitUtr={handleSubmitUtr}
              onDecline={() => handleVerifyPending('failed')}
            />
          )}

          {isPending && payment.method_type !== 'COD' && payment.method_type !== 'UPI' && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-amber-900">
                <p className="font-bold">Sandbox Pending Payment Action</p>
                <p>Simulate the gateway callback to mark this transaction paid or failed.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => handleVerifyPending('success')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs font-semibold cursor-pointer"
                >
                  {verifying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  Approve & Complete Payment
                </button>
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => handleVerifyPending('failed')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold cursor-pointer"
                >
                  Simulate Expired / Failed
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setActiveReceipt(receipt)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EFE9DA] hover:bg-[#E4DCC8] text-[#1B4332] text-sm font-semibold cursor-pointer"
            >
              <Receipt className="w-4 h-4" />
              View Payment Receipt
            </button>

            {status === 'failed' ? (
              <button
                type="button"
                onClick={() => setPaymentResult(null)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-semibold cursor-pointer"
              >
                Try Another Payment Method
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <Link
                to="/orders"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-semibold"
              >
                Track {orders.length > 1 ? `${orders.length} Orders` : 'Order'}
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>

        <PaymentReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <ShoppingBag className="w-12 h-12 text-[#2D6A4F] mx-auto" />
        <h1 className="font-display text-2xl font-bold text-[#1B4332]">Your basket is empty</h1>
        <p className="text-sm text-[#52796F]">
          Add fresh produce from the marketplace before proceeding to checkout.
        </p>
        <Link
          to="/"
          className="inline-flex px-5 py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-semibold"
        >
          Browse Produce
        </Link>
      </div>
    );
  }

  const activeSummary = getActiveMethodSummary();

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D8F3DC] text-[#1B4332] text-xs font-bold mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            Sandbox Payment Gateway · Test Mode (No Real Money)
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B4332]">
            Secure Direct-Farm Checkout
          </h1>
        </div>
        <Link
          to="/payment-methods"
          className="text-sm font-semibold text-[#2D6A4F] hover:text-[#1B4332] hover:underline"
        >
          Manage Saved Payment Methods →
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Address & Payment Method */}
        <div className="lg:col-span-7 space-y-6">
          {/* Delivery Address */}
          <section className="bg-white border border-[#E6E0D0] rounded-2xl p-6 shadow-xs space-y-3">
            <label className="flex items-center gap-2 text-sm font-bold text-[#1B4332]">
              <MapPin className="w-4 h-4 text-[#2D6A4F]" />
              Delivery Address
            </label>
            <textarea
              rows={2}
              required
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              placeholder="House/Flat No., Street, Locality, City, PIN"
              className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#2D6A4F]"
            />
          </section>

          {/* Payment Method Selector */}
          <section className="bg-white border border-[#E6E0D0] rounded-2xl p-6 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#1B4332]">
                Select Payment Method
              </h2>
              <button
                type="button"
                onClick={() => {
                  setShowAddForm((v) => !v);
                  setSelectionMode('new');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#EFE9DA] hover:bg-[#E4DCC8] text-[#1B4332] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {showAddForm ? 'Close New Method Form' : 'Add New UPI / Card'}
              </button>
            </div>

            {loadingMethods ? (
              <div className="py-6 flex items-center gap-2 text-sm text-[#52796F]">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading saved payment methods...
              </div>
            ) : (
              <div className="space-y-3">
                {savedMethods.map((method) => {
                  const isSelected = selectionMode === 'saved' && selectedMethodId === method.id;
                  const Icon = method.method_type === 'UPI' ? Smartphone : CreditCard;
                  return (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => {
                        setSelectionMode('saved');
                        setSelectedMethodId(method.id);
                        setShowAddForm(false);
                      }}
                      className={`w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                        isSelected
                          ? 'border-[#1B4332] bg-[#F2FBF4] ring-2 ring-[#D8F3DC]'
                          : 'border-[#E6E0D0] bg-[#FAF7F0] hover:bg-[#EFE9DA]/60'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-white border border-[#E6E0D0] flex items-center justify-center text-[#1B4332]">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-sm text-[#1B4332] flex items-center gap-2">
                            {method.masked_identifier}
                            {method.is_default === 1 && (
                              <span className="px-2 py-0.5 rounded-full bg-[#D8F3DC] text-[#1B4332] text-[10px] font-bold">
                                Default
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#52796F]">
                            {method.brand} · {method.holder_name}
                          </div>
                        </div>
                      </div>
                      <div
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                          isSelected ? 'border-[#1B4332]' : 'border-[#B8B09C]'
                        }`}
                      >
                        {isSelected && <div className="w-2 h-2 rounded-full bg-[#1B4332]" />}
                      </div>
                    </button>
                  );
                })}

                {/* One-time validated new method preview */}
                {selectionMode === 'new' && newMethodPayload && !showAddForm && (
                  <div className="p-4 rounded-xl border border-[#1B4332] bg-[#F2FBF4] ring-2 ring-[#D8F3DC] flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-[#1B4332]">
                        {activeSummary?.label}
                      </p>
                      <p className="text-xs text-[#52796F]">Validated for one-time checkout</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAddForm(true)}
                      className="text-xs font-semibold text-[#2D6A4F] hover:underline cursor-pointer"
                    >
                      Change
                    </button>
                  </div>
                )}

                {/* Cash on Delivery option */}
                <button
                  type="button"
                  onClick={() => {
                    setSelectionMode('COD');
                    setShowAddForm(false);
                  }}
                  className={`w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                    selectionMode === 'COD'
                      ? 'border-[#1B4332] bg-[#F2FBF4] ring-2 ring-[#D8F3DC]'
                      : 'border-[#E6E0D0] bg-[#FAF7F0] hover:bg-[#EFE9DA]/60'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-white border border-[#E6E0D0] flex items-center justify-center text-[#1B4332]">
                      <Banknote className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-semibold text-sm text-[#1B4332]">Cash on Delivery</div>
                      <div className="text-xs text-[#52796F]">Pay directly upon doorstep delivery</div>
                    </div>
                  </div>
                  <div
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      selectionMode === 'COD' ? 'border-[#1B4332]' : 'border-[#B8B09C]'
                    }`}
                  >
                    {selectionMode === 'COD' && <div className="w-2 h-2 rounded-full bg-[#1B4332]" />}
                  </div>
                </button>
              </div>
            )}

            {/* Inline New Payment Method Form */}
            {showAddForm && (
              <div className="pt-4 border-t border-[#E6E0D0] space-y-4">
                <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-[#1B4332]">
                  <input
                    type="checkbox"
                    checked={saveNewMethod}
                    onChange={(e) => setSaveNewMethod(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#1B4332]"
                  />
                  Save this payment method securely for future orders
                </label>
                <PaymentMethodForm
                  showDefaultToggle={false}
                  submitLabel={saveNewMethod ? 'Save & Use This Method' : 'Use Once For Checkout'}
                  onSubmit={handleNewMethodPrepared}
                  onCancel={
                    savedMethods.length > 0
                      ? () => {
                          setShowAddForm(false);
                          setSelectionMode('saved');
                        }
                      : undefined
                  }
                />
              </div>
            )}

            {/* Sandbox Gateway Simulation Selector */}
            {selectionMode !== 'COD' && (
              <div className="pt-3 border-t border-[#F2ECE0]">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#52796F] mb-1.5">
                  Sandbox Gateway Outcome (Test Controls)
                </label>
                <select
                  value={simulationMode}
                  onChange={(e) => setSimulationMode(e.target.value)}
                  className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] px-3 py-2 text-xs font-semibold text-[#1B4332] focus:outline-none focus:border-[#2D6A4F]"
                >
                  <option value="auto">Auto (Success, or fail@upi / pending@upi / card 0002 / 0003)</option>
                  <option value="success">Force Payment Success</option>
                  <option value="pending">Simulate Pending Payment (Requires Verification)</option>
                  <option value="failed">Simulate Payment Failure (Declined)</option>
                </select>
              </div>
            )}
          </section>
        </div>

        {/* Right: Order Summary & Payment Amount */}
        <aside className="lg:col-span-5 bg-white border border-[#E6E0D0] rounded-2xl p-6 shadow-xs space-y-5 lg:sticky lg:top-24">
          <h2 className="font-display text-lg font-bold text-[#1B4332]">Order Summary</h2>

          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {items.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 text-sm">
                <div className="flex items-center gap-3 min-w-0">
                  <ProduceImage
                    src={item.image_url}
                    alt={item.name}
                    category={item.category}
                    className="w-12 h-12 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-semibold text-[#1B4332] truncate">{item.name}</p>
                    <p className="text-xs text-[#52796F] truncate">
                      {item.farm_name || item.farmer_name} · {item.quantity} kg ×{' '}
                      {formatINR(item.price_per_kg)}
                    </p>
                  </div>
                </div>
                <span className="font-bold text-[#1B4332] shrink-0">
                  {formatINR(item.quantity * item.price_per_kg)}
                </span>
              </div>
            ))}
          </div>

          <div className="border-t border-[#F2ECE0] pt-4 space-y-2 text-sm">
            <div className="flex justify-between text-[#52796F]">
              <span>Produce Subtotal</span>
              <span className="font-semibold text-[#1B4332]">{formatINR(totalAmount)}</span>
            </div>
            <div className="flex justify-between text-[#52796F]">
              <span>Middleman Fee</span>
              <span className="font-semibold text-[#2D6A4F]">₹0 (100% Direct)</span>
            </div>
            <div className="flex justify-between items-center pt-2 border-t border-[#F2ECE0]">
              <span className="text-base font-bold text-[#1B4332]">Total Payment Amount</span>
              <span className="text-2xl font-bold text-[#1B4332]">{formatINR(totalAmount)}</span>
            </div>
          </div>

          {activeSummary && (
            <div className="p-3 rounded-xl bg-[#FAF7F0] border border-[#E6E0D0] text-xs">
              <span className="text-[#52796F] block">Selected Payment Method</span>
              <span className="font-bold text-[#1B4332]">{activeSummary.label}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleOpenConfirmation}
            className="w-full py-3.5 px-4 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            Review & Pay {formatINR(totalAmount)}
          </button>
        </aside>
      </div>

      {/* Explicit Confirmation Modal Before Processing Payment */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !processing && setConfirmOpen(false)}
        >
          <div
            className="bg-white border border-[#E6E0D0] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5 animate-fade-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#D8F3DC] text-[#1B4332] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#1B4332]">
                  Confirm Your Payment
                </h2>
                <p className="text-xs text-[#52796F]">
                  Please review the details below before processing.
                </p>
              </div>
            </div>

            <div className="bg-[#FAF7F0] border border-[#E6E0D0] rounded-xl p-4 space-y-2.5 text-xs">
              <div className="space-y-1.5 pb-2 border-b border-[#E6E0D0]">
                <span className="text-[#52796F] font-semibold block">Items &amp; Full Prices</span>
                {items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2">
                    <span className="text-[#1B4332] font-medium truncate">
                      {item.name} ({item.quantity} kg × {formatINR(item.price_per_kg)})
                    </span>
                    <span className="font-bold text-[#1B4332] shrink-0">
                      {formatINR(item.quantity * item.price_per_kg)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between">
                <span className="text-[#52796F]">Total Payment Amount</span>
                <span className="font-bold text-base text-[#1B4332]">{formatINR(totalAmount)}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#52796F]">Payment Method</span>
                <span className="font-semibold text-[#1B4332] text-right">
                  {activeSummary?.label}
                </span>
              </div>
              <div className="pt-2 border-t border-[#E6E0D0]">
                <span className="text-[#52796F] block">Delivery Address</span>
                <span className="font-medium text-[#344E41]">{deliveryAddress}</span>
              </div>
            </div>

            <p className="text-[11px] text-[#52796F] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#2D6A4F] shrink-0" />
              Sandbox Gateway Test Mode: No real money will be charged.
            </p>

            <div className="flex gap-3">
              <button
                type="button"
                disabled={processing}
                onClick={() => setConfirmOpen(false)}
                className="flex-1 py-2.5 rounded-xl border border-[#DCD4C0] text-sm font-semibold text-[#52796F] hover:bg-[#FAF7F0] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processing}
                onClick={handleProcessConfirmedPayment}
                className="flex-1 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {processing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  `Confirm & Pay ${formatINR(totalAmount)}`
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <PaymentReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </div>
  );
}
