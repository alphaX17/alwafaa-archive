/**
 * Security utilities for sanitizing URLs, images, and WhatsApp links.
 */

export function sanitizeExternalUrl(rawUrl, { allowMailto = false } = {}) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed === '#') return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.href;
    }
    if (allowMailto && parsed.protocol === 'mailto:') {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

export function cleanDirectImageUrl(raw) {
  if (!raw) return '';
  const str = String(raw).trim();
  const match = str.match(/https:\/\/[^\s"'<>]+/i);
  if (!match) return '';
  return sanitizeExternalUrl(match[0]) || '';
}

export function getDirectWhatsAppUrl(phoneOrLink, message = '') {
  if (!phoneOrLink) return '';
  const str = String(phoneOrLink).trim();
  if (/^https:\/\/(wa\.me|chat\.whatsapp\.com)\//i.test(str)) {
    return sanitizeExternalUrl(str) || '';
  }
  let cleaned = str.replace(/\D/g, '');
  if (cleaned.startsWith('00961')) cleaned = cleaned.slice(5);
  else if (cleaned.startsWith('961')) cleaned = cleaned.slice(3);
  else if (cleaned.startsWith('0')) cleaned = cleaned.slice(1);

  if (!cleaned || cleaned.length < 7) return '';
  const base = `https://wa.me/961${cleaned}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
