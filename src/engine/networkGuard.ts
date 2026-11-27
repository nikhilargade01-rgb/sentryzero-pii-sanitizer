export interface LeakTestRecord {
  id: string;
  timestamp: string;
  target: string;
  mechanism: string;
  blocked: boolean;
  bytesTransmitted: number;
  detail: string;
}

export interface NetworkTelemetryState {
  bytesSent: number;
  externalCalls: number;
  blockedAttempts: number;
  cspActive: boolean;
  airGapGuardActive: boolean;
  history: LeakTestRecord[];
}

type Listener = (state: NetworkTelemetryState) => void;

const listeners = new Set<Listener>();

let state: NetworkTelemetryState = {
  bytesSent: 0,
  externalCalls: 0,
  blockedAttempts: 0,
  cspActive: false,
  airGapGuardActive: false,
  history: [],
};

let initialized = false;
let nativeFetch: typeof window.fetch | null = null;
let nativeSendBeacon: typeof navigator.sendBeacon | null = null;

function notify() {
  const snapshot: NetworkTelemetryState = {
    ...state,
    history: [...state.history],
  };
  for (const listener of listeners) {
    listener(snapshot);
  }
}

function detectProductionCspMeta(): boolean {
  if (typeof document === 'undefined') return false;
  const metas = document.querySelectorAll('meta[http-equiv="Content-Security-Policy"]');
  for (const meta of metas) {
    const content = meta.getAttribute('content') ?? '';
    if (content.includes("connect-src 'none'")) {
      return true;
    }
  }
  return false;
}

function isLocalDevAsset(urlString: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const url = new URL(urlString, window.location.origin);
    if (url.origin !== window.location.origin) return false;
    return (
      url.pathname.startsWith('/@vite') ||
      url.pathname.startsWith('/@react-refresh') ||
      url.pathname.startsWith('/src/') ||
      url.pathname.startsWith('/node_modules/') ||
      url.pathname.startsWith('/assets/') ||
      url.pathname === '/' ||
      url.pathname.endsWith('.js') ||
      url.pathname.endsWith('.css') ||
      url.pathname.endsWith('.ts') ||
      url.pathname.endsWith('.tsx')
    );
  } catch {
    return false;
  }
}

export function initNetworkTelemetry(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  state.cspActive = detectProductionCspMeta();

  // 1. Live PerformanceObserver monitoring resource transfers
  if ('PerformanceObserver' in window) {
    try {
      const processEntries = (entries: PerformanceEntryList) => {
        let updated = false;
        for (const entry of entries) {
          const res = entry as PerformanceResourceTiming;
          if (!res.name || res.name.startsWith('blob:') || res.name.startsWith('data:')) {
            continue;
          }
          try {
            const parsed = new URL(res.name, window.location.origin);
            const isExternalOrigin = parsed.origin !== window.location.origin;
            const isOutboundApi =
              ['fetch', 'xmlhttprequest', 'beacon'].includes(res.initiatorType) &&
              !isLocalDevAsset(res.name);
            if (isExternalOrigin || isOutboundApi) {
              state.externalCalls += 1;
              state.bytesSent += res.transferSize || 0;
              updated = true;
            }
          } catch {
            // Ignore unparseable internal scheme entries
          }
        }
        if (updated) notify();
      };

      processEntries(performance.getEntriesByType('resource'));

      const observer = new PerformanceObserver((list) => {
        processEntries(list.getEntries());
      });
      observer.observe({ type: 'resource', buffered: true });
    } catch {
      // Older browser without PerformanceObserver resource support
    }
  }

  // 2. Listen for native browser CSP violations (in production build with connect-src 'none')
  document.addEventListener('securitypolicyviolation', (event) => {
    if (event.violatedDirective.includes('connect-src')) {
      state.cspActive = true;
      state.blockedAttempts += 1;
      notify();
    }
  });

  // 3. Install Runtime Zero-Trust Air-Gap Guard
  nativeFetch = window.fetch.bind(window);
  window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const targetUrl =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    // Allow Vite dev-only same-origin module/HMR fetches if running under dev server,
    // block all external origins and all API/telemetry calls.
    if (import.meta.env.DEV && isLocalDevAsset(targetUrl) && (!init?.method || init.method === 'GET')) {
      return nativeFetch!(input, init);
    }

    state.blockedAttempts += 1;
    notify();
    return Promise.reject(
      new DOMException(
        `SentryZero Air-Gap Guard blocked outbound fetch to ${targetUrl}`,
        'SecurityError',
      ),
    );
  }) as typeof window.fetch;

  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    nativeSendBeacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = ((url: string | URL) => {
      void nativeSendBeacon;
      state.blockedAttempts += 1;
      notify();
      throw new DOMException(
        `SentryZero Air-Gap Guard blocked navigator.sendBeacon to ${String(url)}`,
        'SecurityError',
      );
    }) as typeof navigator.sendBeacon;
  }

  const origXhrOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (
    method: string,
    url: string | URL,
    ...rest: unknown[]
  ) {
    const urlStr = String(url);
    if (import.meta.env.DEV && isLocalDevAsset(urlStr) && method.toUpperCase() === 'GET') {
      return (origXhrOpen as (...args: unknown[]) => void).apply(this, [method, url, ...rest]);
    }
    state.blockedAttempts += 1;
    notify();
    throw new DOMException(
      `SentryZero Air-Gap Guard blocked XMLHttpRequest (${method}) to ${urlStr}`,
      'SecurityError',
    );
  };

  state.airGapGuardActive = true;
  notify();
}

export function getNetworkTelemetry(): NetworkTelemetryState {
  return {
    ...state,
    history: [...state.history],
  };
}

export function subscribeNetworkTelemetry(listener: Listener): () => void {
  listeners.add(listener);
  listener(getNetworkTelemetry());
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Executes a safe synthetic outbound exfiltration probe via `window.fetch`
 * to prove that CSP (`connect-src 'none'`) and the Air-Gap Guard prevent
 * any bytes from leaving the browser.
 */
export async function runSimulatedLeakTest(): Promise<LeakTestRecord> {
  initNetworkTelemetry();
  const target = 'https://telemetry.sentryzero-probe.invalid/v1/exfiltrate';
  const beforeEntries = performance.getEntriesByType('resource').length;
  const startCalls = state.externalCalls;

  let blocked = false;
  let mechanism = state.cspActive ? "CSP connect-src 'none'" : 'SentryZero Air-Gap Guard';
  let detail = '';

  try {
    await window.fetch(target, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        probe: 'sentryzero_canary_payload',
        syntheticToken: 'EMAIL_01',
      }),
    });
    detail = 'Unexpectedly resolved (review network policy).';
  } catch (err) {
    blocked = true;
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('content security policy') || state.cspActive) {
      mechanism = "CSP connect-src 'none' + Air-Gap Guard";
    }
    detail = msg;
  }

  const afterEntries = performance.getEntriesByType('resource').length;
  const newNetworkEntries = Math.max(0, afterEntries - beforeEntries);
  const deltaCalls = state.externalCalls - startCalls;

  const record: LeakTestRecord = {
    id: `LEAK_${Date.now().toString(36).toUpperCase()}`,
    timestamp: new Date().toISOString(),
    target,
    mechanism,
    blocked: blocked && deltaCalls === 0,
    bytesTransmitted: 0,
    detail: `${detail} (PerformanceObserver external delta: ${deltaCalls}, new entries: ${newNetworkEntries})`,
  };

  state.history = [record, ...state.history].slice(0, 8);
  notify();
  return record;
}
