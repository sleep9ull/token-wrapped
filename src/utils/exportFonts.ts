interface FontSpec {
  family: string;
  weight: string;
  url: string;
}

const FONT_SPECS: FontSpec[] = [
  { family: 'IBM Plex Mono', weight: '400', url: '/fonts/ibm-plex-mono-400.woff2?v=2' },
  { family: 'IBM Plex Mono', weight: '500', url: '/fonts/ibm-plex-mono-500.woff2?v=2' },
  { family: 'IBM Plex Mono', weight: '600', url: '/fonts/ibm-plex-mono-600.woff2?v=2' },
  { family: 'Instrument Sans', weight: '400 700', url: '/fonts/instrument-sans-var.woff2?v=2' },
];

let cachedCssPromise: Promise<string> | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

/**
 * Fetches same-origin WOFF2 fonts once and embeds them as inline data URLs
 * so modern-screenshot renders exact Instrument Sans & IBM Plex Mono inside SVG foreignObject.
 */
export function getEmbeddedFontCss(): Promise<string> {
  if (!cachedCssPromise) {
    cachedCssPromise = Promise.all(
      FONT_SPECS.map(async (spec) => {
        const res = await fetch(spec.url);
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || ct.includes('text/html')) {
          throw new Error(`Failed to fetch font ${spec.url}: HTTP ${res.status} (${ct})`);
        }
        const buf = await res.arrayBuffer();
        const b64 = arrayBufferToBase64(buf);
        return `@font-face {
  font-family: '${spec.family}';
  font-style: normal;
  font-weight: ${spec.weight};
  font-display: swap;
  src: url('data:font/woff2;base64,${b64}') format('woff2');
}`;
      })
    )
      .then((rules) => rules.join('\n'))
      .catch((err) => {
        cachedCssPromise = null;
        throw err;
      });
  }
  return cachedCssPromise;
}
