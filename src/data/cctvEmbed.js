/**
 * Safe external-player metadata for public CCTV/webcam sources.
 *
 * Embedded players are rendered directly by the browser. Their URLs are never
 * fetched by the server, proxied, cached, recorded, or used as media endpoints.
 */

const EMBED_PATHS = Object.freeze({
  'vkvideo.ru': /^\/video_ext\.php$/,
  'cameras.inetcom.ru': /^\/embed\/\d+\/?$/,
  'g0.ipcamlive.com': /^\/player\/player\.php$/,
});

/**
 * Return a canonical HTTPS player URL only for a provider/path explicitly
 * approved for iframe embedding. This prevents arbitrary URLs or protocols
 * from entering the iframe surface.
 *
 * @param {unknown} value Candidate player URL.
 * @returns {string} Safe canonical URL, or an empty string.
 */
export function normalizeCctvEmbedUrl(value) {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw || raw.length > 2048) return '';

  try {
    const url = new URL(raw);
    const pathPattern = EMBED_PATHS[url.hostname.toLowerCase()];
    if (
      url.protocol !== 'https:'
      || !pathPattern
      || !pathPattern.test(url.pathname)
      || url.username
      || url.password
      || url.port
      || url.hash
    ) return '';
    return url.href;
  } catch {
    return '';
  }
}

/**
 * Normalize a human-facing source page link. It is opened in a new tab and is
 * never fetched by the application server.
 *
 * @param {unknown} value Candidate source page URL.
 * @returns {string} Canonical HTTPS URL, or an empty string.
 */
export function normalizeCctvSourcePageUrl(value) {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw || raw.length > 2048) return '';

  try {
    const url = new URL(raw);
    if (
      url.protocol !== 'https:'
      || !url.hostname
      || url.username
      || url.password
      || url.port
    ) return '';
    return url.href;
  } catch {
    return '';
  }
}

/**
 * Resolve the capabilities of a camera source.
 *
 * Native feeds retain the existing projection/coverage behavior. Embedded
 * players are external-origin documents and cannot be sampled into Cesium
 * textures. An embedded source may opt into projection only when it also
 * declares a separate native image/video feed; coverage is opt-in because its
 * camera pose must be curated independently of the player.
 *
 * @param {object} [options]
 * @param {unknown} [options.embedUrl]
 * @param {boolean} [options.hasNativeFeed=false]
 * @param {boolean} [options.supportsProjection]
 * @param {boolean} [options.supportsCoverage]
 * @param {boolean} [options.hasCuratedPose=false] Whether a complete camera pose was manually curated.
 * @returns {{presentationType:string,feedConfigured:boolean,supportsProjection:boolean,supportsCoverage:boolean}}
 */
export function resolveCctvCapabilities({
  embedUrl = '',
  hasNativeFeed = false,
  supportsProjection,
  supportsCoverage,
  hasCuratedPose = false,
} = {}) {
  const embedded = Boolean(normalizeCctvEmbedUrl(embedUrl));
  const nativeFeed = hasNativeFeed === true;

  return {
    presentationType: embedded ? 'embedded' : 'native',
    feedConfigured: nativeFeed || embedded,
    supportsProjection: embedded
      ? nativeFeed && supportsProjection === true
      : supportsProjection !== false,
    supportsCoverage: embedded
      ? supportsCoverage === true && hasCuratedPose === true
      : supportsCoverage !== false,
  };
}
