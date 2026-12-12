import { useEffect, useState } from 'react';
import {
  Smartphone,
  ExternalLink,
  Copy,
  Check,
  ShieldAlert,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
} from 'lucide-react';
import { formatINR } from '../api';

export default function UpiPaymentPanel({
  payment,
  upiUri,
  verifying,
  onSubmitUtr,
  onDecline,
}) {
  const [copied, setCopied] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [utr, setUtr] = useState(payment.utr_number || '');
  const [utrError, setUtrError] = useState('');

  const resolvedUri =
    upiUri ||
    `upi://pay?pa=farmersmarket.sandbox@okaxis&pn=Farmers%20Own%20Market&am=${Number(
      payment.amount
    ).toFixed(2)}&cu=INR&tr=${encodeURIComponent(payment.transaction_id)}`;

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const queryPart = resolvedUri.includes('?') ? resolvedUri.split('?')[1] : '';
  const upiApps = [
    { name: 'Google Pay', href: `tez://upi/pay?${queryPart}`, color: 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100' },
    { name: 'PhonePe', href: `phonepe://pay?${queryPart}`, color: 'bg-purple-50 text-purple-800 border-purple-200 hover:bg-purple-100' },
    { name: 'Paytm', href: `paytmmp://pay?${queryPart}`, color: 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100' },
    { name: 'Any UPI App', href: resolvedUri, color: 'bg-[#E8F5E9] text-[#1B4332] border-[#B7E4C7] hover:bg-[#D8F3DC]' },
  ];

  const handleCopyVpa = () => {
    navigator.clipboard?.writeText('farmersmarket.sandbox@okaxis');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleUtrSubmit = async (e) => {
    e.preventDefault();
    setUtrError('');
    const clean = utr.replace(/\D/g, '');
    if (clean.length !== 12) {
      setUtrError('Enter the exact 12-digit UTR / UPI Ref No. shown after payment in your UPI app.');
      return;
    }
    try {
      await onSubmitUtr(clean);
    } catch (err) {
      setUtrError(err.message || 'Could not submit UTR.');
    }
  };

  const hasSubmittedUtr = Boolean(payment.utr_number);

  return (
    <div className="rounded-2xl border border-[#B7E4C7] bg-[#F7FBF8] p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCEEE0] pb-3">
        <div className="flex items-center gap-2">
          <Smartphone className="w-5 h-5 text-[#1B4332]" />
          <h2 className="font-display text-lg font-bold text-[#1B4332]">
            Complete UPI Payment
          </h2>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
          <Clock className="w-3.5 h-3.5" />
          Expires in {mins}:{secs}
        </span>
      </div>

      {/* Security Notice */}
      <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
        <span>
          <strong>Payment Verification Required:</strong> Orders are <strong>never</strong> marked
          Paid unless a valid 12-digit UPI UTR reference is submitted and verified by the Farmer
          or Admin after checking receipt of funds.
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Uploaded PhonePe QR Code */}
        <div className="md:col-span-5 flex flex-col items-center justify-center bg-[#0D0D10] border border-[#27272F] rounded-2xl p-4 shadow-md space-y-2.5">
          <img
            src="/phonepe-qr.jpg"
            alt="PhonePe UPI QR Code - Aravind K V"
            className="w-52 max-w-full rounded-xl object-contain"
          />
          <div className="text-center">
            <p className="text-xs font-bold text-white">Scan &amp; Pay Using PhonePe / UPI</p>
            <p className="text-sm font-bold text-[#B7E4C7]">{formatINR(payment.amount)}</p>
          </div>
          <button
            type="button"
            onClick={handleCopyVpa}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 border border-white/15 text-[11px] font-semibold text-white hover:bg-white/20 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#B7E4C7]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied VPA' : 'farmersmarket.sandbox@okaxis'}
          </button>
        </div>

        {/* App Launchers & UTR Verification Form */}
        <div className="md:col-span-7 space-y-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#52796F] mb-2">
              Open Directly In UPI App
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {upiApps.map((app) => (
                <a
                  key={app.name}
                  href={app.href}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-colors ${app.color}`}
                >
                  <span>{app.name}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#DCEEE0] space-y-3">
            {hasSubmittedUtr ? (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                  <Clock className="w-4 h-4 text-amber-700" />
                  UTR Submitted — Awaiting Farmer / Admin Confirmation
                </div>
                <p className="text-xs text-amber-900">
                  UTR Reference: <span className="font-mono font-bold">{payment.utr_number}</span>
                </p>
                <p className="text-[11px] text-amber-800">
                  Your payment status stays <strong>Pending</strong> until the Farmer or Admin confirms the amount has arrived.
                </p>
              </div>
            ) : (
              <form onSubmit={handleUtrSubmit} className="space-y-2.5">
                <label className="block text-xs font-semibold text-[#344E41]">
                  Enter 12-Digit UPI UTR / Reference Number (after paying) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  value={utr}
                  onChange={(e) => {
                    setUtr(e.target.value.replace(/\D/g, '').slice(0, 12));
                    setUtrError('');
                  }}
                  placeholder="e.g. 434312345678"
                  className="w-full rounded-xl border border-[#DCD4C0] bg-white px-3.5 py-2.5 text-sm font-mono tracking-wider focus:outline-none focus:border-[#2D6A4F]"
                />
                {utrError && (
                  <p className="text-xs text-red-600 flex items-start gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{utrError}</span>
                  </p>
                )}

                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <button
                    type="submit"
                    disabled={verifying}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold cursor-pointer shadow-xs"
                  >
                    {verifying ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    Submit UTR for Verification
                  </button>
                  <button
                    type="button"
                    disabled={verifying}
                    onClick={onDecline}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-red-200 text-red-700 hover:bg-red-50 text-xs sm:text-sm font-semibold cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    Cancel / Not Paid
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
