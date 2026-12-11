/**
 * Centralized Google Apps Script API client for the Private Archive Portal.
 * All sensitive operations use POST with an authenticated session token.
 */

export const SCRIPT_URL = (import.meta.env.VITE_SCRIPT_URL || '').trim();

export async function postAction(payload) {
  if (!SCRIPT_URL) {
    throw new Error('VITE_SCRIPT_URL is not configured');
  }

  const response = await fetch(SCRIPT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return response.json().catch(() => null);
}

export async function verifyAdminToken(token) {
  if (!token || !SCRIPT_URL) return false;
  try {
    const data = await postAction({ action: 'verify_token', adminToken: token });
    return Boolean(data && data.valid === true);
  } catch {
    return null; // network failure -> Fail-Closed in auth guard
  }
}
