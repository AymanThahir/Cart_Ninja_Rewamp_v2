import { useEffect, useRef } from 'react';

// Mock toast — shows a small notification bar at the bottom of the screen
function showToast(message, options = {}) {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('__dev-toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.id = '__dev-toast';
  toast.textContent = message;
  toast.style.cssText = `
    position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%);
    background: ${options.isError ? '#b91c1c' : '#1a1a1a'};
    color: #fff; padding: 10px 20px; border-radius: 8px;
    font-size: 14px; font-family: -apple-system, sans-serif;
    z-index: 99999; box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    pointer-events: none; transition: opacity 0.3s;
  `;
  document.body.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, options.duration ?? 3000);
}

const mockBridge = {
  toast: {
    show: showToast,
  },
  resourcePicker: async (options) => {
    console.log('[Dev mock] resourcePicker called with:', options);
    return [];
  },
  idToken: async () => 'mock-id-token',
  config: { shop: 'dev-store.myshopify.com', apiKey: 'mock-api-key' },
};

export function useAppBridge() {
  return mockBridge;
}

export function TitleBar({ title }) {
  useEffect(() => {
    if (title) document.title = `${title} — Brix`;
  }, [title]);
  return null;
}

export function ResourcePicker({ open, onSelection, onCancel, resourceType }) {
  const calledRef = useRef(false);
  useEffect(() => {
    if (open && !calledRef.current) {
      calledRef.current = true;
      console.log('[Dev mock] ResourcePicker opened for:', resourceType);
      // Auto-cancel so UI doesn't hang
      setTimeout(() => { onCancel?.(); calledRef.current = false; }, 100);
    }
  }, [open, onCancel, resourceType]);
  return null;
}

export function ContextualSaveBar({ saveAction, discardAction }) {
  return null;
}

export function Loading() {
  return null;
}

export function Toast({ content, error, onDismiss, duration }) {
  useEffect(() => {
    showToast(content, { isError: error, duration });
    return () => {};
  }, [content, error, duration]);
  return null;
}
