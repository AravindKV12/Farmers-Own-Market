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
  const clean = String(digits || '').replace(/\D/g, '');
  if (/^4/.test(clean)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(clean)) return 'Mastercard';
  if (/^(60|6521|6522|81|82|508)/.test(clean)) return 'RuPay';
  if (/^3[47]/.test(clean)) return 'American Express';
  return 'Card';
}

export function formatCardNumberInput(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 19);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function formatExpiryInput(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 3) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return digits;
}

export function validatePaymentForm({ methodType, upiId, holderName, cardNumber, expiry, cvv }) {
  const errors = {};

  if (methodType === 'UPI') {
    const trimmedUpi = String(upiId || '').trim();
    const trimmedHolder = String(holderName || '').trim();
    if (!UPI_REGEX.test(trimmedUpi)) {
      errors.upiId = 'Enter a valid UPI ID (e.g. name@okaxis or name@ybl).';
    }
    if (trimmedHolder.length < 2) {
      errors.holderName = 'Please enter an account holder name or label.';
    }
    return errors;
  }

  const trimmedHolder = String(holderName || '').trim();
  const digits = String(cardNumber || '').replace(/\D/g, '');
  const brand = detectCardBrand(digits);
  const expectedCvvLength = brand === 'American Express' ? 4 : 3;

  if (trimmedHolder.length < 2) {
    errors.holderName = 'Cardholder name is required (min 2 characters).';
  }
  if (!/^\d{13,19}$/.test(digits) || !luhnCheck(digits)) {
    errors.cardNumber = 'Enter a valid card number (passes Luhn check).';
  }

  const expiryMatch = /^(\d{2})\/(\d{2})$/.exec(String(expiry || '').trim());
  if (!expiryMatch) {
    errors.expiry = 'Use MM/YY format.';
  } else {
    const month = Number(expiryMatch[1]);
    const year = 2000 + Number(expiryMatch[2]);
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    if (month < 1 || month > 12) {
      errors.expiry = 'Month must be 01 to 12.';
    } else if (year < currentYear || (year === currentYear && month < currentMonth)) {
      errors.expiry = 'Card is expired.';
    }
  }

  const cleanCvv = String(cvv || '').trim();
  if (!/^\d{3,4}$/.test(cleanCvv) || cleanCvv.length !== expectedCvvLength) {
    errors.cvv = `Enter a valid ${expectedCvvLength}-digit CVV.`;
  }

  return errors;
}

export function parseExpiryParts(expiry) {
  const match = /^(\d{2})\/(\d{2})$/.exec(String(expiry || '').trim());
  if (!match) return { expiry_month: 0, expiry_year: 0 };
  return {
    expiry_month: Number(match[1]),
    expiry_year: 2000 + Number(match[2]),
  };
}
