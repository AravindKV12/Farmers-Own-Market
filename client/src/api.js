const TOKEN_KEY = 'fom_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}

export function setToken(token, rememberMe = true) {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  if (token) {
    if (rememberMe) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      sessionStorage.setItem(TOKEN_KEY, token);
    }
  }
}

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

function parseTimestamp(dateString) {
  if (!dateString) return null;
  const raw = String(dateString).trim();
  // Normalize SQLite UTC "YYYY-MM-DD HH:MM:SS" to ISO UTC so local time renders accurately
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(raw)
    ? `${raw.replace(' ', 'T')}Z`
    : raw;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatDate(dateString) {
  if (!dateString) return '';
  const parsed = parseTimestamp(dateString);
  if (!parsed) return dateString;
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTime(dateString) {
  const parsed = parseTimestamp(dateString);
  if (!parsed) return '';
  return parsed.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

export function formatDateTime(dateString) {
  if (!dateString) return '';
  const parsed = parseTimestamp(dateString);
  if (!parsed) return dateString;
  return `${formatDate(dateString)}, ${formatTime(dateString)}`;
}

const CATALOG_CHANNEL = 'fom_catalog_updates';

export function notifyCatalogUpdated() {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(CATALOG_CHANNEL);
      ch.postMessage({ type: 'catalog_updated', ts: Date.now() });
      ch.close();
    }
    localStorage.setItem('fom_catalog_updated_at', String(Date.now()));
  } catch {
    // Ignore storage/channel errors in restricted browsers
  }
}

export function subscribeCatalogUpdates(onUpdate) {
  let ch = null;
  if (typeof BroadcastChannel !== 'undefined') {
    ch = new BroadcastChannel(CATALOG_CHANNEL);
    ch.onmessage = () => onUpdate();
  }

  const handleStorage = (event) => {
    if (event.key === 'fom_catalog_updated_at') {
      onUpdate();
    }
  };
  window.addEventListener('storage', handleStorage);

  return () => {
    if (ch) ch.close();
    window.removeEventListener('storage', handleStorage);
  };
}
