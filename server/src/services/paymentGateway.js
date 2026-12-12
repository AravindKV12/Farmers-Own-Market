import crypto from 'crypto';
import { validateAndSanitizePaymentInput } from './paymentValidation.js';

function randomHex(bytes = 8) {
  return crypto.randomBytes(bytes).toString('hex').toUpperCase();
}

export function generateTransactionId() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `TXN-${datePart}-${randomHex(4)}`;
}

export function generateGatewayReference(prefix = 'gw_pay') {
  return `${prefix}_sandbox_${crypto.randomBytes(8).toString('hex')}`;
}

export function buildUpiIntentUri({ amount, transactionId }) {
  const params = new URLSearchParams({
    pa: 'farmersmarket.sandbox@okaxis',
    pn: 'Farmers Own Market',
    am: Number(amount).toFixed(2),
    cu: 'INR',
    tr: transactionId,
    tn: `Order ${transactionId}`,
  });
  return `upi://pay?${params.toString()}`;
}

/**
 * Tokenizes a payment instrument via the Sandbox Payment Gateway.
 * Raw card numbers and CVV are validated in memory only and never persisted or returned.
 */
export function tokenizePaymentMethod(payload) {
  const result = validateAndSanitizePaymentInput(payload);
  if (result.error) {
    return { error: result.error };
  }

  const { validated } = result;
  return {
    tokenized: {
      gatewayToken: `tok_sandbox_${crypto.randomBytes(12).toString('hex')}`,
      ...validated,
    },
  };
}

/**
 * Processes a payment through the Sandbox Payment Gateway.
 * No real money is charged. Supports deterministic test triggers and explicit sandbox simulation modes.
 */
export function processGatewayPayment({
  amount,
  methodType,
  maskedIdentifier,
  gatewayToken,
  simulationMode = 'auto',
}) {
  if (!Number.isFinite(amount) || amount <= 0) {
    return {
      status: 'failed',
      transactionId: generateTransactionId(),
      gatewayReference: generateGatewayReference(),
      failureReason: 'Invalid payment amount.',
    };
  }

  const transactionId = generateTransactionId();
  const gatewayReference = generateGatewayReference();

  if (methodType === 'COD') {
    return {
      status: 'pending',
      transactionId,
      gatewayReference,
      failureReason: '',
    };
  }

  if (!gatewayToken) {
    return {
      status: 'failed',
      transactionId,
      gatewayReference,
      failureReason: 'Missing payment gateway token.',
    };
  }

  const lowerId = String(maskedIdentifier || '').toLowerCase();

  // Explicit sandbox simulation mode or deterministic test handles/card endings
  let resolvedOutcome = methodType === 'UPI' ? 'pending' : 'success';
  if (simulationMode === 'failed' || simulationMode === 'pending' || simulationMode === 'success') {
    resolvedOutcome = simulationMode;
  } else if (lowerId.includes('fail') || lowerId.endsWith('0002')) {
    resolvedOutcome = 'failed';
  } else if (lowerId.includes('pending') || lowerId.endsWith('0003')) {
    resolvedOutcome = 'pending';
  }

  const upiUri = methodType === 'UPI' ? buildUpiIntentUri({ amount, transactionId }) : '';

  if (resolvedOutcome === 'failed') {
    return {
      status: 'failed',
      transactionId,
      gatewayReference,
      upiUri,
      failureReason:
        methodType === 'UPI'
          ? 'UPI collect request declined or timed out (Sandbox Test).'
          : 'Card authorization declined by issuing bank (Sandbox Test).',
    };
  }

  if (resolvedOutcome === 'pending') {
    return {
      status: 'pending',
      transactionId,
      gatewayReference,
      upiUri,
      failureReason: '',
    };
  }

  return {
    status: 'success',
    transactionId,
    gatewayReference,
    upiUri,
    failureReason: '',
  };
}

/**
 * Simulates polling/confirming a pending payment with the Sandbox Gateway.
 */
export function verifyPendingGatewayPayment({ outcome = 'success' }) {
  if (outcome === 'failed') {
    return {
      status: 'failed',
      failureReason: 'Pending authorization expired or declined by user (Sandbox Test).',
    };
  }
  return {
    status: 'success',
    failureReason: '',
  };
}
