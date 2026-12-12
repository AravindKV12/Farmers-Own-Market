import {
  X,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Printer,
  Download,
  Sprout,
  ShieldCheck,
} from 'lucide-react';
import { formatDate, formatTime, formatINR } from '../api';

export default function PaymentReceiptModal({ receipt, onClose }) {
  if (!receipt) return null;

  const isSuccess = receipt.status === 'success';
  const isPending = receipt.status === 'pending';

  const statusMeta = isSuccess
    ? {
        label: 'Payment Successful',
        badge: 'bg-[#D8F3DC] text-[#1B4332]',
        Icon: CheckCircle2,
      }
    : isPending
      ? {
          label: 'Payment Pending',
          badge: 'bg-amber-100 text-amber-900',
          Icon: Clock,
        }
      : {
          label: 'Payment Failed',
          badge: 'bg-red-100 text-red-800',
          Icon: AlertTriangle,
        };

  const StatusIcon = statusMeta.Icon;

  const handleDownloadText = () => {
    const lines = [
      'FARMERS OWN MARKET — PAYMENT RECEIPT (SANDBOX)',
      '==================================================',
      `Transaction ID   : ${receipt.transaction_id}`,
      `Gateway Ref      : ${receipt.gateway_reference}`,
      `Status           : ${receipt.status.toUpperCase()}`,
      `Date             : ${formatDate(receipt.issued_at) || ''}`,
      `Time             : ${formatTime(receipt.issued_at) || ''}`,
      `Customer         : ${receipt.customer_name || ''} (${receipt.customer_email || ''})`,
      `Payment Method   : ${receipt.masked_identifier || receipt.method_type}`,
      ...(receipt.utr_number ? [`UPI UTR Ref      : ${receipt.utr_number}`] : []),
      `Order ID(s)      : ${(receipt.order_ids || []).map((id) => `#${id}`).join(', ') || 'None (Failed)'}`,
      `Delivery Address : ${receipt.delivery_address || ''}`,
      '',
      'ITEMS:',
      ...(receipt.items || []).map(
        (it) =>
          `- ${it.product_name} (${it.quantity_kg} kg x INR ${it.price_per_kg}) = INR ${(
            it.line_total ?? it.quantity_kg * it.price_per_kg
          ).toFixed(2)}`
      ),
      '',
      `TOTAL AMOUNT     : INR ${Number(receipt.amount || 0).toFixed(2)}`,
      ...(receipt.failure_reason ? [`FAILURE REASON   : ${receipt.failure_reason}`] : []),
      '==================================================',
      'Note: Sandbox Test Transaction — No real money charged.',
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${receipt.transaction_id}-receipt.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#E6E0D0] rounded-2xl max-w-xl w-full max-h-[90vh] overflow-hidden shadow-2xl flex flex-col animate-fade-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-[#1B4332] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Sprout className="w-5 h-5 text-[#B7E4C7]" />
            <div>
              <h2 className="font-display text-lg font-bold leading-tight">Payment Receipt</h2>
              <p className="text-[11px] text-[#B7E4C7]">Farmers Own Market · Direct Farm Pay</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
            aria-label="Close receipt"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F2ECE0]">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${statusMeta.badge}`}
            >
              <StatusIcon className="w-4 h-4" />
              {statusMeta.label}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#52796F]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#2D6A4F]" />
              Sandbox Test Mode
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FAF7F0] border border-[#E6E0D0] rounded-xl p-4 text-xs">
            <div>
              <span className="text-[#52796F] block">Transaction ID</span>
              <span className="font-mono font-bold text-[#1B4332]">{receipt.transaction_id}</span>
            </div>
            <div>
              <span className="text-[#52796F] block">Gateway Reference</span>
              <span className="font-mono font-semibold text-[#344E41]">
                {receipt.gateway_reference}
              </span>
            </div>
            <div>
              <span className="text-[#52796F] block">Payment Method</span>
              <span className="font-semibold text-[#1B4332]">
                {receipt.masked_identifier || receipt.method_type}
              </span>
            </div>
            {receipt.utr_number && (
              <div>
                <span className="text-[#52796F] block">UPI UTR Reference</span>
                <span className="font-mono font-bold text-[#1B4332]">{receipt.utr_number}</span>
              </div>
            )}
            <div>
              <span className="text-[#52796F] block">Date</span>
              <span className="font-semibold text-[#1B4332]">
                {formatDate(receipt.issued_at) || 'Just now'}
              </span>
            </div>
            <div>
              <span className="text-[#52796F] block">Time</span>
              <span className="font-semibold text-[#1B4332]">
                {formatTime(receipt.issued_at) || 'Just now'}
              </span>
            </div>
            {receipt.order_ids?.length > 0 && (
              <div>
                <span className="text-[#52796F] block">Order ID(s)</span>
                <span className="font-semibold text-[#1B4332]">
                  {receipt.order_ids.map((id) => `#${id}`).join(', ')}
                </span>
              </div>
            )}
            <div>
              <span className="text-[#52796F] block">Customer</span>
              <span className="font-semibold text-[#1B4332]">{receipt.customer_name}</span>
            </div>
            {receipt.delivery_address && (
              <div className="sm:col-span-2">
                <span className="text-[#52796F] block">Delivery Address</span>
                <span className="font-medium text-[#344E41]">{receipt.delivery_address}</span>
              </div>
            )}
          </div>

          {receipt.failure_reason && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
              Reason: {receipt.failure_reason}
            </div>
          )}

          {/* Line items */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#52796F] mb-2">
              Order Summary
            </h3>
            <div className="border border-[#E6E0D0] rounded-xl divide-y divide-[#F2ECE0]">
              {(receipt.items || []).map((item, index) => {
                const lineTotal = item.line_total ?? item.quantity_kg * item.price_per_kg;
                return (
                  <div
                    key={`${item.product_name}-${index}`}
                    className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs sm:text-sm"
                  >
                    <div>
                      <span className="font-semibold text-[#1B4332]">{item.product_name}</span>
                      {(item.farm_name || item.farmer_name) && (
                        <span className="text-xs text-[#52796F] block">
                          {item.farm_name || item.farmer_name}
                        </span>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xs text-[#52796F] mr-3">
                        {item.quantity_kg} kg × {formatINR(item.price_per_kg)}
                      </span>
                      <span className="font-semibold text-[#1B4332]">{formatINR(lineTotal)}</span>
                    </div>
                  </div>
                );
              })}
              <div className="px-4 py-3 bg-[#FAF7F0] flex items-center justify-between font-bold text-[#1B4332]">
                <span>Total Amount</span>
                <span className="text-lg">{formatINR(receipt.amount)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-[#FAF7F0] border-t border-[#E6E0D0] flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#DCD4C0] bg-white hover:bg-[#EFE9DA] text-xs font-semibold text-[#1B4332] cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
          <button
            type="button"
            onClick={handleDownloadText}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download Receipt
          </button>
        </div>
      </div>
    </div>
  );
}
