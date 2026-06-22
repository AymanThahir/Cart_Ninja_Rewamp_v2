import { createElement } from 'react';

// Mock for @shopify/shopify-app-react-router/server
export const boundary = {
  error: (error) => createElement('div', {
    style: { padding: '20px', fontFamily: 'monospace', color: '#b91c1c', background: '#fef2f2', margin: '20px', borderRadius: '8px' }
  }, `Dev error: ${error?.message ?? String(error)}`),
  headers: (_headersArgs) => ({}),
};
