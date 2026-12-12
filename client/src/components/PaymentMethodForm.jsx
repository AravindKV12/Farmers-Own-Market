import { useState } from 'react';
import {
  Smartphone,
  CreditCard,
  ShieldCheck,
  Lock,
  Sparkles,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import {
  detectCardBrand,
  formatCardNumberInput,
  formatExpiryInput,
  parseExpiryParts,
  validatePaymentForm,
} from '../utils/paymentValidation';

const TABS = [
  { key: 'UPI', label: 'UPI', Icon: Smartphone },
  { key: 'DEBIT_CARD', label: 'Debit Card', Icon: CreditCard },
  { key: 'CREDIT_CARD', label: 'Credit Card', Icon: CreditCard },
];

export default function PaymentMethodForm({
  initialType = 'UPI',
  showDefaultToggle = true,
  submitLabel = 'Save Payment Method',
  submitting = false,
  onSubmit,
  onCancel,
}) {
  const [methodType, setMethodType] = useState(initialType);
  const [upiId, setUpiId] = useState('');
  const [holderName, setHolderName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [isDefault, setIsDefault] = useState(true);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');

  const cardDigits = cardNumber.replace(/\D/g, '');
  const detectedBrand = cardDigits.length >= 2 ? detectCardBrand(cardDigits) : '';

  const resetSensitiveFields = () => {
    setCardNumber('');
    setExpiry('');
    setCvv('');
    setUpiId('');
    setErrors({});
    setServerError('');
  };

  const handleTabSwitch = (nextType) => {
    setMethodType(nextType);
    setErrors({});
    setServerError('');
  };

  const fillSandboxTest = () => {
    setErrors({});
    setServerError('');
    if (methodType === 'UPI') {
      setUpiId('freshbuyer@okhdfcbank');
      setHolderName('Sandbox UPI Account');
    } else if (methodType === 'DEBIT_CARD') {
      setHolderName('Ananya Sharma');
      setCardNumber('4111 1111 1111 4242');
      setExpiry('12/28');
      setCvv('123');
    } else {
      setHolderName('Ananya Sharma');
      setCardNumber('5500 0000 0000 0004');
      setExpiry('10/29');
      setCvv('456');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');

    const validationErrors = validatePaymentForm({
      methodType,
      upiId,
      holderName,
      cardNumber,
      expiry,
      cvv,
    });

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const payload =
      methodType === 'UPI'
        ? {
            method_type: 'UPI',
            upi_id: upiId.trim().toLowerCase(),
            holder_name: holderName.trim(),
            is_default: isDefault,
          }
        : {
            method_type: methodType,
            holder_name: holderName.trim(),
            card_number: cardDigits,
            ...parseExpiryParts(expiry),
            cvv: cvv.trim(),
            is_default: isDefault,
          };

    try {
      await onSubmit(payload);
      // Immediately clear raw card number & CVV from component memory
      resetSensitiveFields();
    } catch (err) {
      setServerError(err.message || 'Could not save payment method.');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Method Type Tabs */}
      <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-[#FAF7F0] border border-[#E6E0D0]">
        {TABS.map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => handleTabSwitch(key)}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              methodType === key
                ? 'bg-[#1B4332] text-white shadow-xs'
                : 'text-[#52796F] hover:text-[#1B4332]'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Sandbox Helper Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#E8F5E9] border border-[#B7E4C7] text-xs text-[#1B4332]">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <ShieldCheck className="w-4 h-4 text-[#2D6A4F] shrink-0" />
          Sandbox Gateway · Raw card numbers, CVV & UPI PIN are never stored.
        </span>
        <button
          type="button"
          onClick={fillSandboxTest}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#B7E4C7] font-semibold text-[#1B4332] hover:bg-[#FAF7F0] cursor-pointer"
        >
          <Sparkles className="w-3 h-3" />
          Fill Test {methodType === 'UPI' ? 'UPI' : 'Card'}
        </button>
      </div>

      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm font-medium"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
          <span>{serverError}</span>
        </div>
      )}

      {methodType === 'UPI' ? (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#344E41] mb-1">
              UPI ID (VPA) *
            </label>
            <input
              type="text"
              value={upiId}
              onChange={(e) => {
                setUpiId(e.target.value);
                setErrors((prev) => ({ ...prev, upiId: undefined }));
              }}
              placeholder="e.g. name@okhdfcbank, name@ybl"
              className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#2D6A4F]"
            />
            {errors.upiId && <p className="text-xs text-red-600 mt-1">{errors.upiId}</p>}
            <p className="text-[11px] text-[#52796F] mt-1">
              Tip: Use <code className="font-semibold">fail@upi</code> or{' '}
              <code className="font-semibold">pending@upi</code> at checkout to test failure/pending states.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#344E41] mb-1">
              Account Holder / Label *
            </label>
            <input
              type="text"
              value={holderName}
              onChange={(e) => {
                setHolderName(e.target.value);
                setErrors((prev) => ({ ...prev, holderName: undefined }));
              }}
              placeholder="e.g. Primary GPay / PhonePe"
              className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#2D6A4F]"
            />
            {errors.holderName && (
              <p className="text-xs text-red-600 mt-1">{errors.holderName}</p>
            )}
          </div>

          <div className="text-xs text-[#52796F] bg-[#FAF7F0] border border-[#E6E0D0] rounded-xl p-3 flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-[#2D6A4F] shrink-0" />
            <span>
              We never ask for or store your UPI PIN. Authorization takes place in your UPI app.
            </span>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#344E41] mb-1">
              Name on {methodType === 'DEBIT_CARD' ? 'Debit' : 'Credit'} Card *
            </label>
            <input
              type="text"
              autoComplete="cc-name"
              value={holderName}
              onChange={(e) => {
                setHolderName(e.target.value);
                setErrors((prev) => ({ ...prev, holderName: undefined }));
              }}
              placeholder="e.g. Ananya Sharma"
              className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#2D6A4F]"
            />
            {errors.holderName && (
              <p className="text-xs text-red-600 mt-1">{errors.holderName}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-[#344E41]">
                Card Number *
              </label>
              {detectedBrand && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#D8F3DC] text-[#1B4332]">
                  {detectedBrand}
                </span>
              )}
            </div>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="cc-number"
              value={cardNumber}
              onChange={(e) => {
                setCardNumber(formatCardNumberInput(e.target.value));
                setErrors((prev) => ({ ...prev, cardNumber: undefined }));
              }}
              placeholder="4111 1111 1111 4242"
              className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] px-3.5 py-2.5 text-sm font-mono tracking-wider focus:outline-none focus:border-[#2D6A4F]"
            />
            {errors.cardNumber && (
              <p className="text-xs text-red-600 mt-1">{errors.cardNumber}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#344E41] mb-1">
                Expiry (MM/YY) *
              </label>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="cc-exp"
                value={expiry}
                onChange={(e) => {
                  setExpiry(formatExpiryInput(e.target.value));
                  setErrors((prev) => ({ ...prev, expiry: undefined }));
                }}
                placeholder="12/28"
                className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:border-[#2D6A4F]"
              />
              {errors.expiry && <p className="text-xs text-red-600 mt-1">{errors.expiry}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#344E41] mb-1">
                CVV *
              </label>
              <input
                type="password"
                inputMode="numeric"
                autoComplete="cc-csc"
                maxLength={4}
                value={cvv}
                onChange={(e) => {
                  setCvv(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setErrors((prev) => ({ ...prev, cvv: undefined }));
                }}
                placeholder="•••"
                className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:border-[#2D6A4F]"
              />
              {errors.cvv && <p className="text-xs text-red-600 mt-1">{errors.cvv}</p>}
            </div>
          </div>

          <div className="text-xs text-[#52796F] bg-[#FAF7F0] border border-[#E6E0D0] rounded-xl p-3 flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-[#2D6A4F] shrink-0" />
            <span>
              Tokenized securely by our Sandbox Gateway — only card brand and last 4 digits are retained.
            </span>
          </div>
        </div>
      )}

      {showDefaultToggle && (
        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isDefault}
            onChange={(e) => setIsDefault(e.target.checked)}
            className="w-4 h-4 rounded accent-[#1B4332]"
          />
          <span className="text-sm font-medium text-[#1B4332]">
            Set as default payment method
          </span>
        </label>
      )}

      <div className="flex items-center justify-end gap-3 pt-1">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl border border-[#DCD4C0] text-sm font-semibold text-[#52796F] hover:bg-[#FAF7F0] cursor-pointer"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 shadow-sm cursor-pointer"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
