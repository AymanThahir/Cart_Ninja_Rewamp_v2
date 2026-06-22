const MOCK_SHOP = 'dev-store.myshopify.com';

const MOCK_PRODUCTS = [
  { node: { id: 'gid://shopify/Product/1', title: 'Classic Cotton Tee', handle: 'classic-cotton-tee', featuredImage: { url: 'https://placehold.co/200x200/e2e8f0/64748b?text=Tee' }, variants: { edges: [{ node: { id: 'gid://shopify/ProductVariant/1', price: '29.99' } }] } } },
  { node: { id: 'gid://shopify/Product/2', title: 'Premium Hoodie', handle: 'premium-hoodie', featuredImage: { url: 'https://placehold.co/200x200/dbeafe/3b82f6?text=Hoodie' }, variants: { edges: [{ node: { id: 'gid://shopify/ProductVariant/2', price: '59.99' } }] } } },
  { node: { id: 'gid://shopify/Product/3', title: 'Slim Chinos', handle: 'slim-chinos', featuredImage: { url: 'https://placehold.co/200x200/dcfce7/16a34a?text=Chinos' }, variants: { edges: [{ node: { id: 'gid://shopify/ProductVariant/3', price: '49.99' } }] } } },
  { node: { id: 'gid://shopify/Product/4', title: 'Leather Belt', handle: 'leather-belt', featuredImage: { url: 'https://placehold.co/200x200/fef9c3/ca8a04?text=Belt' }, variants: { edges: [{ node: { id: 'gid://shopify/ProductVariant/4', price: '19.99' } }] } } },
  { node: { id: 'gid://shopify/Product/5', title: 'Canvas Sneakers', handle: 'canvas-sneakers', featuredImage: { url: 'https://placehold.co/200x200/fce7f3/db2777?text=Shoes' }, variants: { edges: [{ node: { id: 'gid://shopify/ProductVariant/5', price: '79.99' } }] } } },
];

function createGraphqlMock() {
  return async (query) => {
    const q = typeof query === 'string' ? query : (query?.toString?.() ?? '');
    const data = {};

    if (q.includes('currentAppInstallation')) {
      data.currentAppInstallation = { activeSubscriptions: [] };
    }
    if (q.includes('currencyCode')) {
      data.shop = { currencyCode: 'USD' };
    }
    if (q.includes('discountNodes')) {
      data.discountNodes = { edges: [] };
    }
    if (q.includes('products') && !q.includes('upsellProducts')) {
      data.products = { edges: MOCK_PRODUCTS };
    }
    if (q.includes('collections')) {
      data.collections = { edges: [] };
    }
    if (q.includes('DiscountCodeBxgy') || q.includes('discountAutomaticBxgy')) {
      data.discountAutomaticBxgyCreate = { automaticDiscountNode: { id: 'gid://shopify/DiscountAutomaticNode/1' }, userErrors: [] };
    }
    if (q.includes('appSubscriptionCreate')) {
      data.appSubscriptionCreate = {
        appSubscription: { id: 'gid://shopify/AppSubscription/1', confirmationUrl: 'http://localhost:3000/app/billing' },
        userErrors: [],
      };
    }
    if (q.includes('page') || q.includes('pageCreate') || q.includes('pageUpdate')) {
      data.pageCreate = { page: { id: 'gid://shopify/OnlineStorePage/1', handle: 'mock-page' }, userErrors: [] };
      data.pageUpdate = { page: { id: 'gid://shopify/OnlineStorePage/1', handle: 'mock-page' }, userErrors: [] };
    }

    return { json: async () => ({ data }), ok: true, status: 200 };
  };
}

export const authenticate = {
  admin: async (_request) => ({
    session: { shop: MOCK_SHOP, accessToken: 'mock-token', id: 'mock-session-id' },
    admin: { graphql: createGraphqlMock() },
  }),
  webhook: async (_request) => ({
    shop: MOCK_SHOP,
    topic: 'MOCK_TOPIC',
    payload: {},
    session: { shop: MOCK_SHOP },
    admin: null,
  }),
};

export const unauthenticated = {
  admin: async (_shop) => ({ admin: { graphql: createGraphqlMock() } }),
};

export const login = async (_request) => null;
export const registerWebhooks = async () => {};
export const sessionStorage = { storeSession: async () => {}, loadSession: async () => null, deleteSession: async () => {} };
export const addDocumentResponseHeaders = (_request, _responseHeaders) => {};
export const apiVersion = 'October25';
export default { authenticate, unauthenticated, login, registerWebhooks, sessionStorage, addDocumentResponseHeaders };
