import { useEffect } from 'react';

// Polyfill window.shopify so App Bridge CDN script doesn't throw
if (typeof window !== 'undefined' && !window.shopify) {
  window.shopify = {
    toast: { show: () => {} },
    resourcePicker: async () => [],
    idToken: async () => 'mock-token',
    config: { shop: 'dev-store.myshopify.com', apiKey: 'mock' },
  };
}

const SIDEBAR_CSS = `
  body { margin: 0; padding: 0; background: #f1f1f1; }

  s-app-nav {
    display: flex !important;
    flex-direction: column;
    position: fixed !important;
    left: 0 !important;
    top: 0 !important;
    bottom: 0 !important;
    width: 240px !important;
    background: #ffffff !important;
    border-right: 1px solid #e1e3e5 !important;
    padding: 0 !important;
    z-index: 100 !important;
    overflow-y: auto;
    box-sizing: border-box;
  }

  s-app-nav::before {
    content: 'Brix';
    display: block;
    color: #1a1a1a !important;
    font-size: 14px;
    font-weight: 700;
    padding: 20px 16px 18px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    border-bottom: 1px solid #e1e3e5;
    margin-bottom: 6px;
    letter-spacing: 0.3px;
  }

  s-link {
    display: block !important;
    padding: 9px 16px !important;
    color: #303030 !important;
    font-size: 14px !important;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif !important;
    font-weight: 500 !important;
    cursor: pointer !important;
    border-radius: 8px !important;
    margin: 2px 8px !important;
    text-decoration: none !important;
    transition: background 0.1s, color 0.1s;
    line-height: 1.5 !important;
    user-select: none;
  }

  s-link:hover {
    background: #f1f1f1 !important;
    color: #1a1a1a !important;
  }

  s-link[data-active] {
    background: #ebebeb !important;
    color: #1a1a1a !important;
    font-weight: 600 !important;
  }

  #__dev-main {
    margin-left: 240px;
    min-height: 100vh;
    box-sizing: border-box;
  }
`;

const SHADOW_LINK_CSS = `
  a {
    color: #303030 !important;
    text-decoration: none !important;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif !important;
    font-size: 14px !important;
    font-weight: 500 !important;
    display: block !important;
  }
  :host(:hover) a { color: #1a1a1a !important; }
  :host([data-active]) a { color: #1a1a1a !important; font-weight: 600 !important; }
`;

function injectShadowStyles(el) {
  if (!el.shadowRoot) return;
  let style = el.shadowRoot.querySelector('style[data-dev-nav]');
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('data-dev-nav', '');
    el.shadowRoot.appendChild(style);
  }
  style.textContent = SHADOW_LINK_CSS;
}

function DevSidebarBehavior() {
  useEffect(() => {
    function updateActive() {
      const path = window.location.pathname;
      document.querySelectorAll('s-link').forEach((el) => {
        injectShadowStyles(el);
        const href = el.getAttribute('href') || '';
        const isActive =
          path === href ||
          (href !== '/app' && href.length > 4 && path.startsWith(href));
        if (isActive) {
          el.setAttribute('data-active', '');
        } else {
          el.removeAttribute('data-active');
        }
      });
    }

    function handleClick(e) {
      const link = e.composedPath().find((n) => n.tagName === 'S-LINK');
      if (!link) return;
      const href = link.getAttribute('href');
      if (!href) return;
      e.preventDefault();
      window.history.pushState({}, '', href);
      window.dispatchEvent(new PopStateEvent('popstate', { state: {} }));
      updateActive();
    }

    // Inject sidebar CSS into <head> (client-only, avoids SSR hydration mismatch).
    // Always refresh the contents so edits take effect on hot-reload instead of
    // keeping a stale stylesheet from a previous session.
    let styleEl = document.getElementById('__dev-sidebar-css');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = '__dev-sidebar-css';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = SIDEBAR_CSS;

    document.addEventListener('click', handleClick);
    window.addEventListener('popstate', updateActive);
    updateActive();

    // Re-inject after a short delay in case shadow roots attach late
    const t = setTimeout(updateActive, 300);

    return () => {
      document.removeEventListener('click', handleClick);
      window.removeEventListener('popstate', updateActive);
      clearTimeout(t);
    };
  }, []);

  return null;
}

export function AppProvider({ children }) {
  return (
    <>
      <DevSidebarBehavior />
      <div id="__dev-main">{children}</div>
    </>
  );
}
