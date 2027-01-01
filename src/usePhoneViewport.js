import { useEffect, useSyncExternalStore } from 'react';

const phoneViewport = typeof window !== 'undefined'
  ? window.matchMedia('(max-width: 767px)')
  : null;

const touchPointer = typeof window !== 'undefined'
  ? window.matchMedia('(pointer: coarse)')
  : null;

function subscribeToViewport(listener) {
  if (!phoneViewport) return () => {};
  phoneViewport.addEventListener('change', listener);
  if (touchPointer) touchPointer.addEventListener('change', listener);
  return () => {
    phoneViewport.removeEventListener('change', listener);
    if (touchPointer) touchPointer.removeEventListener('change', listener);
  };
}

function isMobileUserAgent() {
  if (typeof navigator === 'undefined') return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');
}

const getSnapshot = () => {
  if (!phoneViewport) return false;
  return phoneViewport.matches;
};

const getServerSnapshot = () => false;

/**
 * Reliable mobile viewport detector.
 * Syncs `data-viewport="mobile|desktop"` and `data-touch="true|false"` on <html>
 * so CSS and JS always know when mobile view is open.
 */
export default function usePhoneViewport() {
  const isPhone = useSyncExternalStore(subscribeToViewport, getSnapshot, getServerSnapshot);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const isTouch = Boolean(touchPointer?.matches || isMobileUserAgent());
    document.documentElement.dataset.viewport = isPhone ? 'mobile' : 'desktop';
    document.documentElement.dataset.touch = isTouch ? 'true' : 'false';
  }, [isPhone]);

  return isPhone;
}
