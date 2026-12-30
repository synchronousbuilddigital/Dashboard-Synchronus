import { useSyncExternalStore } from 'react';

const phoneViewport = window.matchMedia('(width < 768px)');
function subscribeToViewport(listener) {
  phoneViewport.addEventListener('change', listener);
  return () => phoneViewport.removeEventListener('change', listener);
}

const getSnapshot = () => phoneViewport.matches;

export default function usePhoneViewport() {
  return useSyncExternalStore(subscribeToViewport, getSnapshot);
}
