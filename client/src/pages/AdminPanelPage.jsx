import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Users,
  BadgeCheck,
  Clock,
  ShoppingBag,
  IndianRupee,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { apiRequest, formatDate, formatINR } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function AdminPanelPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState(null);
  const [verifyingTxn, setVerifyingTxn] = useState('');

  const loadOverview = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    setLoading(true);
    try {
      const data = await apiRequest('/admin/overview');
      setOverview(data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <ShieldCheck className="w-12 h-12 text-[#2D6A4F] mx-auto" />
        <h1 className="font-display text-2xl font-bold text-[#1B4332]">
          Admin Access Required
        </h1>
        <p className="text-sm text-[#52796F]">
          Use the 1-Click Admin Demo login to review platform metrics and verify farmer accounts.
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

  const handleToggleVerify = async (farmer) => {
    setTogglingId(farmer.id);
    const nextVerified = farmer.verified !== 1;
    try {
      const res = await apiRequest(`/admin/farmers/${farmer.id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ verified: nextVerified }),
      });

      setOverview((prev) => {
        if (!prev) return prev;
        const updatedFarmers = prev.farmers.map((f) =>
          f.id === farmer.id ? res.farmer : f
        );
        const verifiedCount = updatedFarmers.filter((f) => f.verified === 1).length;
        return {
          ...prev,
          farmers: updatedFarmers,
          stats: {
            ...prev.stats,
            verifiedFarmers: verifiedCount,
            pendingFarmers: updatedFarmers.length - verifiedCount,
          },
        };
      });

      showToast(
        nextVerified
          ? `${farmer.farm_name || farmer.name} is now verified!`
          : `Verification revoked for ${farmer.farm_name || farmer.name}.`,
        nextVerified ? 'success' : 'info'
      );
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleVerifyOrderPayment = async (transactionId, outcome) => {
    setVerifyingTxn(transactionId);
    try {
      await apiRequest(`/payments/${transactionId}/verify`, {
        method: 'POST',
        body: JSON.stringify({ outcome }),
      });
      await loadOverview();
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
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B4332]">
          Admin Control Center
        </h1>
        <p className="text-sm text-[#52796F] mt-1">
          Verify local farmer onboarding, monitor marketplace orders, and track platform health.
        </p>
      </div>

      {loading || !overview ? (
        <div className="py-16 flex items-center justify-center gap-2 text-[#2D6A4F]">
          <Loader2 className="w-6 h-6 animate-spin" />
          <span className="text-sm font-medium">Loading platform overview...</span>
        </div>
      ) : (
        <>
          {/* Stat Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E6E0D0] rounded-2xl p-5 flex items-center gap-4 shadow-xs">
              <div className="w-12 h-12 rounded-xl bg-[#D8F3DC] text-[#1B4332] flex items-center justify-center">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#52796F]">
                  Total Users
                </p>
                <p className="text-2xl font-bold text-[#1B4332]">{overview.stats.totalUsers}</p>
              </div>
            </div>

            <div className="bg-white border border-[#E6E0D0] rounded-2xl p-5 flex items-center gap-4 shadow-xs">
              <div className="w-12 h-12 rounded-xl bg-[#D8F3DC] text-[#1B4332] flex items-center justify-center">
                <BadgeCheck className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#52796F]">
                  Verified Farmers
                </p>
                <p className="text-2xl font-bold text-[#1B4332]">
                  {overview.stats.verifiedFarmers}{' '}
                  <span className="text-xs font-semibold text-amber-700">
                    ({overview.stats.pendingFarmers} pending)
                  </span>
                </p>
              </div>
            </div>

            <div className="bg-white border border-[#E6E0D0] rounded-2xl p-5 flex items-center gap-4 shadow-xs">
              <div className="w-12 h-12 rounded-xl bg-[#EFE9DA] text-[#1B4332] flex items-center justify-center">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#52796F]">
                  Total Orders
                </p>
                <p className="text-2xl font-bold text-[#1B4332]">{overview.stats.totalOrders}</p>
              </div>
            </div>

            <div className="bg-white border border-[#E6E0D0] rounded-2xl p-5 flex items-center gap-4 shadow-xs">
              <div className="w-12 h-12 rounded-xl bg-[#EFE9DA] text-[#1B4332] flex items-center justify-center">
                <IndianRupee className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#52796F]">
                  Direct Farm GMV
                </p>
                <p className="text-2xl font-bold text-[#1B4332]">
                  {formatINR(overview.stats.totalRevenue)}
                </p>
              </div>
            </div>
          </section>

          {/* Farmer Verification Table */}
          <section className="bg-white border border-[#E6E0D0] rounded-2xl overflow-hidden shadow-xs">
            <div className="px-6 py-4 border-b border-[#E6E0D0]">
              <h2 className="font-display text-lg font-bold text-[#1B4332]">
                Farmer Verification Directory ({overview.farmers.length})
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#FAF7F0] text-xs uppercase tracking-wider text-[#52796F]">
                  <tr>
                    <th className="px-6 py-3 font-bold">Farmer & Farm</th>
                    <th className="px-4 py-3 font-bold">Location</th>
                    <th className="px-4 py-3 font-bold">Contact</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="px-6 py-3 font-bold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2ECE0]">
                  {overview.farmers.map((farmer) => (
                    <tr key={farmer.id} className="hover:bg-[#FAF7F0]/60 transition-colors">
                      <td className="px-6 py-3.5">
                        <div className="font-semibold text-[#1B4332]">
                          {farmer.farm_name || 'Local Farm'}
                        </div>
                        <div className="text-xs text-[#52796F]">{farmer.name}</div>
                      </td>
                      <td className="px-4 py-3.5 text-[#344E41]">{farmer.location}</td>
                      <td className="px-4 py-3.5 text-xs text-[#52796F]">
                        <div>{farmer.email}</div>
                        <div>{farmer.phone}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        {farmer.verified === 1 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#D8F3DC] text-[#1B4332]">
                            <BadgeCheck className="w-3.5 h-3.5" />
                            Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                            <Clock className="w-3.5 h-3.5" />
                            Pending
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={togglingId === farmer.id}
                          onClick={() => handleToggleVerify(farmer)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                            farmer.verified === 1
                              ? 'bg-[#EFE9DA] hover:bg-[#E4DCC8] text-[#344E41]'
                              : 'bg-[#1B4332] hover:bg-[#2D6A4F] text-white'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {farmer.verified === 1 ? 'Revoke' : 'Approve / Verify'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* All Orders Table */}
          <section className="bg-white border border-[#E6E0D0] rounded-2xl overflow-hidden shadow-xs">
            <div className="px-6 py-4 border-b border-[#E6E0D0]">
              <h2 className="font-display text-lg font-bold text-[#1B4332]">
                All Platform Orders ({overview.orders.length})
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#FAF7F0] text-xs uppercase tracking-wider text-[#52796F]">
                  <tr>
                    <th className="px-6 py-3 font-bold">Order #</th>
                    <th className="px-4 py-3 font-bold">Customer</th>
                    <th className="px-4 py-3 font-bold">Items & Farm</th>
                    <th className="px-4 py-3 font-bold">Payment</th>
                    <th className="px-4 py-3 font-bold">Amount</th>
                    <th className="px-6 py-3 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2ECE0]">
                  {overview.orders.map((order) => (
                    <tr key={order.id} className="hover:bg-[#FAF7F0]/60 transition-colors">
                      <td className="px-6 py-3.5 font-bold text-[#1B4332]">
                        #{order.id}
                        <div className="text-[11px] font-normal text-[#52796F]">
                          {formatDate(order.created_at)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-[#1B4332]">{order.customer_name}</div>
                        <div className="text-xs text-[#52796F]">{order.customer_email}</div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#344E41]">
                        {order.items?.map((it) => (
                          <div key={it.id}>
                            <span className="font-semibold">{it.product_name}</span> ({it.quantity_kg} kg) ·{' '}
                            <span className="text-[#52796F]">{it.farm_name || it.farmer_name}</span>
                          </div>
                        ))}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-[#344E41] space-y-1">
                        <div>{order.payment_method}</div>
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
                        {order.utr_number && (
                          <div className="font-mono text-[11px] text-[#1B4332]">
                            UTR: {order.utr_number}
                          </div>
                        )}
                        {order.payment_status === 'pending' &&
                          order.payment_method === 'UPI' &&
                          order.transaction_id && (
                            <div className="flex flex-wrap gap-1 pt-1">
                              <button
                                type="button"
                                disabled={verifyingTxn === order.transaction_id}
                                onClick={() => handleVerifyOrderPayment(order.transaction_id, 'success')}
                                className="px-2 py-1 rounded bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Confirm Paid
                              </button>
                              <button
                                type="button"
                                disabled={verifyingTxn === order.transaction_id}
                                onClick={() => handleVerifyOrderPayment(order.transaction_id, 'failed')}
                                className="px-2 py-1 rounded bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-semibold cursor-pointer"
                              >
                                Not Paid
                              </button>
                            </div>
                          )}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-[#1B4332]">
                        {formatINR(order.total_amount)}
                      </td>
                      <td className="px-6 py-3.5">
                        <span className="px-2.5 py-1 rounded-full bg-[#D8F3DC] text-[#1B4332] text-xs font-bold">
                          {order.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
