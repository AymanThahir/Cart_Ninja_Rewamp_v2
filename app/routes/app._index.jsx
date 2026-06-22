import { useState } from 'react';
import { useLoaderData, useRouteError, useNavigate } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { Page, Text } from '@shopify/polaris';
import { authenticate } from "../shopify.server";
import { useCurrency } from "../components/CurrencyContext";
import { usePlan } from "../components/PlanContext";
import { formatAmount } from "../utils/currency.shared";
import BrixBar from "../components/ai-agent/BrixBar";

const DEFAULT_ANALYTICS = {
  checkout_click: 0,
  coupon_click: 0,
  upsell_click: 0,
  upsell_revenue_generated: 0,
  cartdrawer_total_revenue: 0,
  cartdrawer_total_coupon_applied: 0,
};

function toCount(value) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

function toAmount(value) {
  if (value === null || value === undefined || value === "") return 0;
  const numeric = typeof value === "number"
    ? value
    : Number.parseFloat(String(value).replace(/[^0-9.-]/g, ""));
  return Number.isFinite(numeric) ? Math.max(0, numeric) : 0;
}

function normalizeAnalyticsState(payload = {}) {
  return {
    checkout_click: toCount(payload.checkout_click),
    coupon_click: toCount(payload.coupon_click),
    upsell_click: toCount(payload.upsell_click),
    upsell_revenue_generated: toAmount(payload.upsell_revenue_generated),
    cartdrawer_total_revenue: toAmount(payload.cartdrawer_total_revenue),
    cartdrawer_total_coupon_applied: toCount(payload.cartdrawer_total_coupon_applied),
  };
}

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  try {
    fetch("https://int.thecartninja.com/install_shop.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shop }),
    }).catch(console.error);
  } catch (error) {
    console.error("Failed to call install_shop.php", error);
  }

  let initialAnalytics = { ...DEFAULT_ANALYTICS };
  let initialAnalyticsError = false;

  try {
    const requestUrl = new URL(request.url);
    const today = new Date().toISOString().split('T')[0];
    const apiUrl = `${requestUrl.origin}/api/analytics?shop=${encodeURIComponent(shop)}&startDate=${today}&endDate=${today}`;
    const response = await fetch(apiUrl, {
      method: "GET",
      headers: { Accept: "application/json", "ngrok-skip-browser-warning": "true" },
    });
    const payload = await response.json();
    if (response.ok && payload?.success) {
      initialAnalytics = normalizeAnalyticsState(payload.data);
    } else {
      initialAnalyticsError = true;
    }
  } catch {
    initialAnalyticsError = true;
  }

  return { shop, initialAnalytics, initialAnalyticsError };
};

const STEPS = [
  {
    num: '01', title: 'Enable App Embed',
    desc: 'Activate the Brix embed in your Shopify theme editor.',
    color: '#667eea',
  },
  {
    num: '02', title: 'Customize Cart Drawer',
    desc: 'Design your cart with colors, fonts, and layout options.',
    color: '#10b981',
  },
  {
    num: '03', title: 'Set Up Upsells',
    desc: 'Add upsell products to increase average order value.',
    color: '#f59e0b',
  },
  {
    num: '04', title: 'Create Coupons',
    desc: 'Build discount coupons and coupon banners for your store.',
    color: '#8b5cf6',
  },
  {
    num: '05', title: 'Configure FBT',
    desc: 'Set up Frequently Bought Together widgets on product pages.',
    color: '#ec4899',
  },
  {
    num: '06', title: 'Track Analytics',
    desc: 'Monitor revenue, clicks, and conversions in real-time.',
    color: '#06b6d4',
  },
];

function StepCard({ step }) {
  return (
    <div style={{
      background: '#fff',
      border: '1px solid #e5e7eb',
      borderRadius: '12px',
      overflow: 'hidden',
      flex: '1 1 0',
      minWidth: 0,
    }}>
      <div style={{
        height: '100px',
        background: `linear-gradient(135deg, ${step.color}15, ${step.color}30)`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderBottom: '1px solid #f0f0f0',
      }}>
        <div style={{
          width: '52px', height: '52px', borderRadius: '50%',
          background: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: `0 4px 16px ${step.color}40`,
          fontSize: '18px', fontWeight: '800', color: step.color,
        }}>
          {step.num}
        </div>
      </div>
      <div style={{ padding: '12px 14px' }}>
        <div style={{
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          width: '24px', height: '24px', borderRadius: '50%',
          background: step.color, color: '#fff',
          fontSize: '11px', fontWeight: '700',
          marginBottom: '6px',
        }}>
          {parseInt(step.num, 10)}
        </div>
        <div style={{ marginBottom: '4px' }}>
          <Text as="p" variant="bodySm" fontWeight="semibold">{step.title}</Text>
        </div>
        <Text as="p" variant="bodyXs" tone="subdued">{step.desc}</Text>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { shop, initialAnalytics, initialAnalyticsError } = useLoaderData();
  const { symbol: currencySymbol, code: currencyCode } = useCurrency();
  const { isPro } = usePlan();
  const navigate = useNavigate();

  const analytics = normalizeAnalyticsState(initialAnalytics);
  const [carouselPage, setCarouselPage] = useState(0);
  const [videoPlaying, setVideoPlaying] = useState(false);

  const stepsPerPage = 6;
  const maxPage = Math.ceil(STEPS.length / stepsPerPage) - 1;
  const visibleSteps = STEPS.slice(carouselPage * stepsPerPage, carouselPage * stepsPerPage + stepsPerPage);

  const kpiRows = [
    [
      { label: 'Total Cart Revenue', value: formatAmount(analytics.cartdrawer_total_revenue, currencySymbol, currencyCode), accent: '#008060', sub: 'Today' },
      { label: 'Upsell Revenue',     value: formatAmount(analytics.upsell_revenue_generated, currencySymbol, currencyCode), accent: '#6366f1', sub: 'Today' },
      { label: 'Coupons Applied',    value: String(analytics.cartdrawer_total_coupon_applied), accent: '#f59e0b', sub: 'Today' },
    ],
    [
      { label: 'Checkout Clicks',    value: String(analytics.checkout_click),  accent: '#10b981', sub: 'Today' },
      { label: 'Upsell Clicks',      value: String(analytics.upsell_click),    accent: '#8b5cf6', sub: 'Today' },
      { label: 'Coupon Clicks',      value: String(analytics.coupon_click),    accent: '#ec4899', sub: 'Today' },
    ],
  ];

  return (
    <Page fullWidth title="Home">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

        {/* ── Brix AI: talk to Brix ── */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '28px 0 12px' }}>
          {/* Heading + subtitle */}
          <h2 style={{ fontSize: '44px', fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.5px', color: '#1a1a1a', margin: 0 }}>Ask Brix</h2>
          <div style={{ marginTop: '10px', marginBottom: '24px', maxWidth: '560px' }}>
            <Text as="p" variant="bodyLg" tone="subdued">Your AI store assistant — describe what you want and Brix will set it up.</Text>
          </div>

          <BrixBar size="lg" />
        </div>

        {/* ── Row 1: Tutorial (left) + App Status + Plan (right) — equal height ── */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '20px', alignItems: 'stretch' }}>

          {/* Tutorial video */}
          <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e1e3e5', padding: '20px', display: 'flex', flexDirection: 'column' }}>
            <div style={{ marginBottom: '12px' }}>
              <Text as="h2" variant="headingMd">Build with Video Guide</Text>
              <div style={{ marginTop: '4px' }}>
                <Text as="p" variant="bodySm" tone="subdued">Follow a quick walkthrough to set up Brix on your store</Text>
              </div>
            </div>

            <div
              onClick={() => setVideoPlaying(true)}
              style={{
                position: 'relative', borderRadius: '10px', overflow: 'hidden',
                background: 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 45%, #0f172a 100%)',
                flex: 1, minHeight: '300px', cursor: 'pointer',
                display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center', gap: '14px',
              }}
            >
              {videoPlaying ? (
                <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#000' }}>
                  <Text as="p" variant="bodyMd"><span style={{ color: '#fff' }}>Video coming soon</span></Text>
                </div>
              ) : (
                <>
                  {/* Ninja logo / wordmark */}
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '14px', letterSpacing: '4px', color: 'rgba(255,255,255,0.5)', marginBottom: '6px', textTransform: 'uppercase' }}>
                      Meet
                    </div>
                    <div style={{ fontSize: '34px', fontWeight: '900', color: '#fff', letterSpacing: '2px', lineHeight: 1 }}>
                      BRIX
                    </div>
                    <div style={{
                      width: '40px', height: '2px', margin: '8px auto',
                      background: 'linear-gradient(90deg, #667eea, #10b981)',
                      borderRadius: '1px',
                    }} />
                  </div>

                  {/* Play button */}
                  <div style={{
                    width: '60px', height: '60px', borderRadius: '50%',
                    background: 'rgba(255,255,255,0.12)',
                    backdropFilter: 'blur(8px)',
                    border: '2px solid rgba(255,255,255,0.25)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <div style={{
                      width: 0, height: 0,
                      borderTop: '13px solid transparent',
                      borderBottom: '13px solid transparent',
                      borderLeft: '20px solid #fff',
                      marginLeft: '4px',
                    }} />
                  </div>

                  <div style={{ fontSize: '16px', fontWeight: '600', color: '#c7d2fe', letterSpacing: '1px' }}>
                    Tutorial
                  </div>
                  <div style={{ position: 'absolute', bottom: '12px', fontSize: '11px', color: 'rgba(255,255,255,0.4)' }}>
                    Click to play
                  </div>
                </>
              )}
            </div>

            <div style={{ marginTop: '12px' }}>
              <Text as="p" variant="bodySm" tone="subdued">
                Watch the setup flow: enable the embed, customize your cart, add upsells, and track revenue.
              </Text>
            </div>
          </div>

          {/* Right column: App Status + Plan */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

            {/* App Status */}
            <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e1e3e5', padding: '20px' }}>
              <div style={{ marginBottom: '12px' }}>
                <Text as="h2" variant="headingMd">App Status</Text>
              </div>
              <div style={{ marginBottom: '8px' }}>
                <span style={{
                  display: 'inline-flex', alignItems: 'center', gap: '6px',
                  padding: '3px 10px', borderRadius: '20px',
                  background: '#f1f8f5', border: '1px solid #b5e3d8',
                  fontSize: '12px', fontWeight: '600', color: '#008060',
                }}>
                  <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#008060', display: 'inline-block' }} />
                  Active
                </span>
              </div>
              <div style={{ marginBottom: '14px' }}>
                <Text as="p" variant="bodySm" tone="subdued">
                  App embed is live on your storefront. Manage activation from the Cart Editor.
                </Text>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button
                  onClick={() => navigate('/app/cartdrawer')}
                  style={{
                    width: '100%', padding: '8px', borderRadius: '8px',
                    border: '1px solid #e1e3e5', background: '#fff',
                    color: '#374151', fontSize: '13px', fontWeight: '600',
                    cursor: 'pointer',
                  }}
                >
                  Manage in Cart Editor
                </button>
                <button
                  onClick={() => window.open(`https://${shop}/admin/themes/current/editor?context=apps`, '_blank')}
                  style={{
                    width: '100%', padding: '8px', borderRadius: '8px',
                    border: '1px solid #e1e3e5', background: '#fff',
                    color: '#374151', fontSize: '13px', fontWeight: '500',
                    cursor: 'pointer',
                  }}
                >
                  Open Theme Editor
                </button>
              </div>
            </div>

            {/* Plan */}
            <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e1e3e5', padding: '20px' }}>
              <div style={{ marginBottom: '12px' }}>
                <Text as="h2" variant="headingMd">Plan</Text>
              </div>
              <div style={{ marginBottom: '8px' }}>
                <span style={{
                  display: 'inline-flex', alignItems: 'center',
                  padding: '3px 10px', borderRadius: '20px',
                  background: isPro ? '#f0f4ff' : '#f6f0ff',
                  border: `1px solid ${isPro ? '#b8c5f7' : '#d3b8f7'}`,
                  fontSize: '12px', fontWeight: '600',
                  color: isPro ? '#3c5adb' : '#6d28d9',
                }}>
                  {isPro ? 'Pro' : 'Starter'}
                </span>
              </div>
              <div style={{ marginBottom: '14px' }}>
                <Text as="p" variant="bodySm" tone="subdued">
                  {isPro
                    ? 'You have full access to all Brix features.'
                    : 'Upgrade to unlock unlimited upsells, advanced analytics, and priority support.'}
                </Text>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '14px' }}>
                {(isPro ? [
                  'Unlimited upsell rules',
                  'Advanced analytics & reporting',
                  'Priority support',
                ] : [
                  '3 active upsell rules',
                  'Basic analytics and reporting',
                  'Standard storefront support',
                ]).map(f => (
                  <div key={f} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ color: '#008060', fontWeight: '700', fontSize: '13px' }}>✓</span>
                    <Text as="span" variant="bodySm">{f}</Text>
                  </div>
                ))}
              </div>
              {!isPro && (
                <button
                  onClick={() => navigate('/app/subscribe')}
                  style={{
                    width: '100%', padding: '8px', borderRadius: '8px',
                    border: '1px solid #e1e3e5', background: '#fff',
                    color: '#374151', fontSize: '13px', fontWeight: '600',
                    cursor: 'pointer',
                  }}
                >
                  Upgrade Plan
                </button>
              )}
            </div>

          </div>
        </div>

        {/* ── Row 2: Performance Overview (full width) ── */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <Text as="h2" variant="headingMd">Performance Overview (Today)</Text>
            <button
              onClick={() => navigate('/app/analytics')}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: '#667eea', fontSize: '13px', fontWeight: '600',
                display: 'flex', alignItems: 'center', gap: '4px',
              }}
            >
              View Details →
            </button>
          </div>
          {kpiRows.map((row, ri) => (
            <div key={ri} style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px', marginBottom: ri === 0 ? '14px' : 0 }}>
              {row.map(k => (
                <div key={k.label} style={{
                  background: '#fff', borderRadius: '10px', padding: '18px',
                  border: '1px solid #e1e3e5', borderLeft: `4px solid ${k.accent}`,
                  boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                }}>
                  <Text as="p" variant="bodySm" tone="subdued">{k.label}</Text>
                  <div style={{ margin: '6px 0 4px' }}>
                    <Text as="p" variant="headingLg" fontWeight="bold">{k.value}</Text>
                  </div>
                  <Text as="p" variant="bodyXs" tone="subdued">{k.sub}</Text>
                </div>
              ))}
            </div>
          ))}
        </div>

        {/* ── Row 3: Build It This Way carousel ── */}
        <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e1e3e5', padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <div>
              <Text as="h2" variant="headingMd">Build It This Way</Text>
              <div style={{ marginTop: '4px' }}>
                <Text as="p" variant="bodySm" tone="subdued">Follow these steps to launch your Brix setup.</Text>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={() => setCarouselPage(p => Math.max(0, p - 1))}
                disabled={carouselPage === 0}
                style={{
                  width: '32px', height: '32px', borderRadius: '50%',
                  border: '1px solid #e1e3e5', background: carouselPage === 0 ? '#f9fafb' : '#fff',
                  cursor: carouselPage === 0 ? 'default' : 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '18px', color: carouselPage === 0 ? '#c9cccf' : '#374151',
                  lineHeight: 1,
                }}
              >
                ‹
              </button>
              <button
                onClick={() => setCarouselPage(p => Math.min(maxPage, p + 1))}
                disabled={carouselPage === maxPage}
                style={{
                  width: '32px', height: '32px', borderRadius: '50%',
                  border: '1px solid #e1e3e5', background: carouselPage === maxPage ? '#f9fafb' : '#fff',
                  cursor: carouselPage === maxPage ? 'default' : 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '18px', color: carouselPage === maxPage ? '#c9cccf' : '#374151',
                  lineHeight: 1,
                }}
              >
                ›
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '14px', overflow: 'hidden' }}>
            {visibleSteps.map(step => (
              <StepCard key={step.num} step={step} />
            ))}
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginTop: '16px' }}>
            {Array.from({ length: maxPage + 1 }).map((_, i) => (
              <button
                key={i}
                onClick={() => setCarouselPage(i)}
                style={{
                  width: i === carouselPage ? '20px' : '8px',
                  height: '8px', borderRadius: '4px', border: 'none',
                  cursor: 'pointer', padding: 0,
                  background: i === carouselPage ? '#667eea' : '#e1e3e5',
                  transition: 'all 0.2s',
                }}
              />
            ))}
          </div>
        </div>

        {/* ── Row 4: Dark CTA ── */}
        <div style={{
          borderRadius: '16px',
          background: 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 50%, #0f172a 100%)',
          padding: '36px 44px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: '24px',
        }}>
          <div>
            <div style={{ marginBottom: '6px' }}>
              <Text as="h2" variant="headingLg" fontWeight="bold">
                <span style={{ color: '#fff' }}>Ready to boost your cart revenue?</span>
              </Text>
            </div>
            <Text as="p" variant="bodySm">
              <span style={{ color: 'rgba(255,255,255,0.6)' }}>
                Customize your cart drawer, add upsells, and track performance — all in one place.
              </span>
            </Text>
          </div>
          <button
            onClick={() => navigate('/app/cartdrawer')}
            style={{
              background: '#fff', color: '#0f172a',
              border: 'none', borderRadius: '10px',
              padding: '13px 26px', fontSize: '14px', fontWeight: '700',
              cursor: 'pointer', whiteSpace: 'nowrap',
              boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
              transition: 'transform 0.15s, box-shadow 0.15s',
            }}
            onMouseOver={e => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 6px 20px rgba(0,0,0,0.4)'; }}
            onMouseOut={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.3)'; }}
          >
            Open Cart Editor →
          </button>
        </div>

      </div>
    </Page>
  );
}

export function ErrorBoundary() {
  return boundary.error(useRouteError());
}
export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
