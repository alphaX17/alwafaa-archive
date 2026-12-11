import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { postAction, verifyAdminToken } from '../api/client';
import { useToast } from '../context/ToastContext';

export const ARCHIVE_SESSION_KEY = 'alwafaa_archive_admin';
export const ARCHIVE_TOKEN_KEY = 'alwafaa_archive_token';

export function getAdminSession() {
  try {
    const adminName = sessionStorage.getItem(ARCHIVE_SESSION_KEY) || '';
    const token = sessionStorage.getItem(ARCHIVE_TOKEN_KEY) || '';
    if (!adminName || !token) return null;
    return { adminName, token };
  } catch {
    return null;
  }
}

export function setAdminSession(adminName, token) {
  try {
    sessionStorage.setItem(ARCHIVE_SESSION_KEY, adminName || 'مشرف الأرشيف');
    if (token) {
      sessionStorage.setItem(ARCHIVE_TOKEN_KEY, token);
    }
  } catch {}
}

export function clearAdminSession() {
  try {
    sessionStorage.removeItem(ARCHIVE_SESSION_KEY);
    sessionStorage.removeItem(ARCHIVE_TOKEN_KEY);
  } catch {}
}

export async function logoutAdminSession() {
  let token = '';
  try {
    token = sessionStorage.getItem(ARCHIVE_TOKEN_KEY) || '';
  } catch {}
  clearAdminSession();
  if (token) {
    try {
      await postAction({ action: 'admin_logout', adminToken: token });
    } catch {}
  }
}

/**
 * Fail-Closed route guard: renders protected pages ONLY when server verifies token === true.
 */
export function useArchiveGuard() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [session, setSession] = useState(getAdminSession);
  const [verified, setVerified] = useState(false);

  const handleUnauthorized = useCallback(
    (msg = 'انتهت صلاحية الجلسة، يرجى إعادة تسجيل الدخول.') => {
      logoutAdminSession();
      setSession(null);
      setVerified(false);
      showToast(msg, 'error');
      navigate('/', { replace: true });
    },
    [navigate, showToast]
  );

  useEffect(() => {
    const current = getAdminSession();
    if (!current) {
      clearAdminSession();
      setVerified(false);
      navigate('/', { replace: true });
      return undefined;
    }

    let active = true;
    verifyAdminToken(current.token).then((valid) => {
      if (!active) return;
      if (valid === true) {
        setVerified(true);
      } else if (valid === false) {
        handleUnauthorized();
      } else {
        setVerified(false);
        showToast('تعذر التحقق من صلاحية الجلسة مع السيرفر.', 'error');
        navigate('/', { replace: true });
      }
    });

    return () => {
      active = false;
    };
  }, [navigate, handleUnauthorized, showToast]);

  return {
    isAuthenticated: Boolean(session) && verified,
    adminName: session?.adminName || '',
    token: session?.token || '',
    handleUnauthorized,
  };
}
