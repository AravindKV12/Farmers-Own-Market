import { SAVED_PAYMENT_TYPES } from '../constants.js';

const UPI_REGEX = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/;

export function luhnCheck(digits) {
  let sum = 0;
  let doubleDigit = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (!Number.isInteger(digit)) return false;
    if (doubleDigit) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    doubleDigit = !doubleDigit;
  }
  return sum % 10 === 0;
}

export function detectCardBrand(digits) {
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^(60|6521|6522|81|82|508)/.test(digits)) return 'RuPay';
  if (/^3[47]/.test(digits)) return 'American Express';
  return 'Card';
}

export function validateAndSanitizePaymentInput(payload = {}) {
  // Explicitly refuse any UPI PIN submission to enforce PCI/NPCI-safe practices
  if (payload.upi_pin || payload.upiPin || payload.pin) {
    return {
      error: 'Security policy: UPI PIN must never be submitted or stored.',
    };
  }

  const methodType = payload.method_type;
  if (!SAVED_PAYMENT_TYPES.includes(methodType)) {
    return {
      error: `Payment method must be one of: ${SAVED_PAYMENT_TYPES.join(', ')}.`,
    };
  }

  if (methodType === 'UPI') {
    const upiId = String(payload.upi_id || '').trim().toLowerCase();
    const holderName = String(payload.holder_name || 'UPI Account').trim();

    if (!UPI_REGEX.test(upiId)) {
      return { error: 'Enter a valid UPI ID (e.g. ananya@okhdfcbank).' };
    }
    if (holderName.length < 2) {
      return { error: 'Account label / name must be at least 2 characters.' };
    }

    const handle = upiId.split('@')[1]?.toUpperCase() || 'UPI';
    return {
      validated: {
        methodType: 'UPI',
        holderName,
        brand: `UPI (${handle})`,
        maskedIdentifier: upiId,
        last4: '',
        expiryMonth: null,
        expiryYear: null,
      },
    };
  }

  // DEBIT_CARD or CREDIT_CARD
  const holderName = String(payload.holder_name || '').trim();
  const rawDigits = String(payload.card_number || '').replace(/[\s-]/g, '');
  const expiryMonth = Number(payload.expiry_month);
  const expiryYearRaw = Number(payload.expiry_year);
  const expiryYear = expiryYearRaw < 100 ? 2000 + expiryYearRaw : expiryYearRaw;
  const cvv = String(payload.cvv || '').trim();

  if (holderName.length < 2) {
    return { error: 'Cardholder name is required (min 2 characters).' };
  }
  if (!/^\d{13,19}$/.test(rawDigits) || !luhnCheck(rawDigits)) {
    return { error: 'Invalid card number. Please check the digits.' };
  }

  const brand = detectCardBrand(rawDigits);
  const expectedCvvLength = brand === 'American Express' ? 4 : 3;
  if (!/^\d{3,4}$/.test(cvv) || cvv.length !== expectedCvvLength) {
    return { error: `CVV must be ${expectedCvvLength} digits for ${brand}.` };
  }

  if (!Number.isInteger(expiryMonth) || expiryMonth < 1 || expiryMonth > 12) {
    return { error: 'Expiry month must be between 01 and 12.' };
  }
  if (!Number.isInteger(expiryYear) || expiryYear < 2024 || expiryYear > 2050) {
    return { error: 'Enter a valid expiry year.' };
  }

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  if (expiryYear < currentYear || (expiryYear === currentYear && expiryMonth < currentMonth)) {
    return { error: 'This card is expired. Please use a valid expiry date.' };
  }

  const last4 = rawDigits.slice(-4);
  const cardKindLabel = methodType === 'DEBIT_CARD' ? 'Debit' : 'Credit';

  return {
    validated: {
      methodType,
      holderName,
      brand: `${brand} ${cardKindLabel}`,
      maskedIdentifier: `${brand} ${cardKindLabel} •••• ${last4}`,
      last4,
      expiryMonth,
      expiryYear,
    },
  };
}
