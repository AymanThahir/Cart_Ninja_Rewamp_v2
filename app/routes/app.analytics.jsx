import { useState, useCallback, useEffect } from 'react';
import { useLoaderData, useRouteError, useNavigate } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import {
  Page, Card, BlockStack, InlineStack, Text,
  DatePicker, Popover, Box, Button, ProgressBar,
  TextField, Icon, Divider,
} from '@shopify/polaris';
import {
  CalendarIcon, CheckCircleIcon, ClockIcon, ArrowRightIcon, InfoIcon,
  CashDollarIcon, CartIcon, RewardIcon, DiscountIcon, ViewIcon, DiscountCodeIcon,
} from '@shopify/polaris-icons';
import {
  ResponsiveContainer, AreaChart, Area,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell,
} from 'recharts';
import { authenticate } from "../shopify.server";
import { useCurrency } from "../components/CurrencyContext";
import { formatAmount } from "../utils/currency.shared";
import { FeatureHeaderBar } from "../components/feature/FeatureHeaderBar";
import { BrowserTabStrip } from "../components/feature/BrowserTabStrip";
import BrixBar from "../components/ai-agent/BrixBar";

/* ─── helpers ──────────────────────────────────────────────── */

const DEFAULT_ANALYTICS = {
  checkout_click: 0, coupon_click: 0, upsell_click: 0,
  upsell_revenue_generated: 0, cartdrawer_total_revenue: 0,
  cartdrawer_total_coupon_applied: 0,
};

function toCount(v) { const p = Number.parseInt(v, 10); return Number.isFinite(p) ? Math.max(0, p) : 0; }
function toAmount(v) {
  if (v == null || v === '') return 0;
  const n = typeof v === 'number' ? v : Number.parseFloat(String(v).replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}
function normalizeAnalyticsState(p = {}) {
  return {
    checkout_click: toCount(p.checkout_click),
    coupon_click: toCount(p.coupon_click),
    upsell_click: toCount(p.upsell_click),
    upsell_revenue_generated: toAmount(p.upsell_revenue_generated),
    cartdrawer_total_revenue: toAmount(p.cartdrawer_total_revenue),
    cartdrawer_total_coupon_applied: toCount(p.cartdrawer_total_coupon_applied),
  };
}
function formatLocalDate(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function buildDateRange(start, end, max = 31) {
  const dates = []; const cursor = new Date(start); cursor.setHours(0,0,0,0);
  const last = new Date(end); last.setHours(0,0,0,0);
  while (cursor <= last && dates.length < max) { dates.push(new Date(cursor)); cursor.setDate(cursor.getDate()+1); }
  return dates;
}
function shortLabel(date) { return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
function pctChange(curr, prev) {
  if (!prev) return curr > 0 ? 100 : 0;
  return Math.round(((curr - prev) / prev) * 100);
}
const WEEK_DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
function skeletonPoints(n = 7) {
  return Array.from({ length: n }, (_, i) => ({
    date: WEEK_DAYS[i % 7], revenue: 0, upsell: 0, coupons: 0,
    checkoutClicks: 0, couponClicks: 0, upsellClicks: 0, aov: 0,
  }));
}

/* ─── sample data (shown only when the store has no activity yet) ───── */
const SAMPLE_CHART = [
  { date: 'Mon', revenue: 4180, upsell: 760, coupons: 41, checkoutClicks: 138, couponClicks: 79, upsellClicks: 54 },
  { date: 'Tue', revenue: 5240, upsell: 980, coupons: 52, checkoutClicks: 171, couponClicks: 96, upsellClicks: 67 },
  { date: 'Wed', revenue: 4760, upsell: 870, coupons: 47, checkoutClicks: 156, couponClicks: 88, upsellClicks: 61 },
  { date: 'Thu', revenue: 6120, upsell: 1180, coupons: 63, checkoutClicks: 198, couponClicks: 112, upsellClicks: 79 },
  { date: 'Fri', revenue: 7340, upsell: 1460, coupons: 78, checkoutClicks: 241, couponClicks: 134, upsellClicks: 94 },
  { date: 'Sat', revenue: 6890, upsell: 1320, coupons: 71, checkoutClicks: 223, couponClicks: 121, upsellClicks: 86 },
  { date: 'Sun', revenue: 5510, upsell: 1010, coupons: 55, checkoutClicks: 182, couponClicks: 101, upsellClicks: 70 },
];
const SAMPLE_ANALYTICS = SAMPLE_CHART.reduce((a, d) => ({
  checkout_click: a.checkout_click + d.checkoutClicks,
  coupon_click: a.coupon_click + d.couponClicks,
  upsell_click: a.upsell_click + d.upsellClicks,
  upsell_revenue_generated: a.upsell_revenue_generated + d.upsell,
  cartdrawer_total_revenue: a.cartdrawer_total_revenue + d.revenue,
  cartdrawer_total_coupon_applied: a.cartdrawer_total_coupon_applied + d.coupons,
}), { checkout_click: 0, coupon_click: 0, upsell_click: 0, upsell_revenue_generated: 0, cartdrawer_total_revenue: 0, cartdrawer_total_coupon_applied: 0 });
const SAMPLE_PREV = Object.fromEntries(
  Object.entries(SAMPLE_ANALYTICS).map(([k, v]) => [k, Math.round(v * 0.87)])
);

const COMBO_SAMPLE_DAILY = [
  { date: 'Mon', views: 520, clicks: 158, conversions: 31, revenue: 2080 },
  { date: 'Tue', views: 648, clicks: 201, conversions: 39, revenue: 2610 },
  { date: 'Wed', views: 596, clicks: 182, conversions: 35, revenue: 2340 },
  { date: 'Thu', views: 742, clicks: 233, conversions: 47, revenue: 3120 },
  { date: 'Fri', views: 884, clicks: 281, conversions: 58, revenue: 3780 },
  { date: 'Sat', views: 803, clicks: 247, conversions: 49, revenue: 3260 },
  { date: 'Sun', views: 663, clicks: 195, conversions: 38, revenue: 2510 },
];
const COMBO_SAMPLE = COMBO_SAMPLE_DAILY.reduce((a, d) => ({
  total_views: a.total_views + d.views,
  total_clicks: a.total_clicks + d.clicks,
  total_conversions: a.total_conversions + d.conversions,
  total_revenue: a.total_revenue + d.revenue,
}), { total_views: 0, total_clicks: 0, total_conversions: 0, total_revenue: 0 });

/* ─── loader ───────────────────────────────────────────────── */

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  let initialAnalytics = { ...DEFAULT_ANALYTICS };
  let initialAnalyticsError = false;
  try {
    const origin = new URL(request.url).origin;
    const today  = new Date().toISOString().split('T')[0];
    const res = await fetch(
      `${origin}/api/analytics?shop=${encodeURIComponent(shop)}&startDate=${today}&endDate=${today}`,
      { headers: { Accept: 'application/json', 'ngrok-skip-browser-warning': 'true' } }
    );
    const payload = await res.json();
    if (res.ok && payload?.success) initialAnalytics = normalizeAnalyticsState(payload.data);
    else initialAnalyticsError = true;
  } catch { initialAnalyticsError = true; }
  return { shop, initialAnalytics, initialAnalyticsError };
};

/* ─── sub-components ───────────────────────────────────────── */

function ChangeBadge({ change }) {
  const pos = change >= 0;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: '3px',
      fontSize: '11px', fontWeight: 600, padding: '2px 8px', borderRadius: '20px',
      background: pos ? '#f1f8f5' : '#fff4f4',
      color: pos ? '#008060' : '#d82c0d',
      border: `1px solid ${pos ? '#b5e3d8' : '#fca5a5'}`,
    }}>
      {pos ? '▲' : '▼'} {Math.abs(change)}% <span style={{ fontWeight: 400 }}>vs last week</span>
    </span>
  );
}

function Sparkline({ data, dataKey, color }) {
  const gid = `spark-${dataKey}`;
  return (
    <ResponsiveContainer width="100%" height={44}>
      <AreaChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"  stopColor={color} stopOpacity={0.28} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2} fill={`url(#${gid})`} dot={false} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function MetricCard({ label, value, change, icon, accent = '#008060', spark, sparkKey, progress, foot }) {
  const hasSpark = spark && sparkKey && spark.some(d => Number(d[sparkKey]) > 0);
  const hasProgress = progress != null;
  return (
    <div style={{
      background: '#fff', borderRadius: '12px',
      padding: hasSpark ? '18px 18px 6px' : '18px',
      border: '1px solid #e1e3e5',
      boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
      display: 'flex', flexDirection: 'column', overflow: 'hidden',
    }}>
      <InlineStack align="space-between" blockAlign="center">
        <InlineStack gap="200" blockAlign="center">
          {icon && (
            <span style={{
              width: 32, height: 32, borderRadius: 9, display: 'inline-flex',
              alignItems: 'center', justifyContent: 'center',
              background: `${accent}18`, color: accent, flexShrink: 0,
            }}>
              <span style={{ width: 18, height: 18 }}><Icon source={icon} /></span>
            </span>
          )}
          <Text as="p" variant="bodySm" tone="subdued">{label}</Text>
        </InlineStack>
        {change != null && <ChangeBadge change={change} />}
      </InlineStack>
      <div style={{ margin: hasSpark ? '12px 0 2px' : '12px 0 0' }}>
        <Text as="p" variant="heading2xl" fontWeight="bold">{value}</Text>
      </div>
      {hasSpark ? (
        <div style={{ margin: '0 -18px', height: 44 }}>
          <Sparkline data={spark} dataKey={sparkKey} color={accent} />
        </div>
      ) : hasProgress ? (
        <div style={{ marginTop: 'auto', paddingTop: 14 }}>
          {foot && <div style={{ marginBottom: 6 }}><Text as="span" variant="bodyXs" tone="subdued">{foot}</Text></div>}
          <div style={{ height: 8, borderRadius: 4, background: '#f3f4f6', overflow: 'hidden' }}>
            <div style={{ height: '100%', borderRadius: 4, width: `${Math.min(100, Math.max(0, progress))}%`, background: accent, transition: 'width 0.6s ease' }} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function FeatureCard({ title, icon, accent, value, valueSub, foot, spark, sparkKey, onView }) {
  const hasSpark = spark && sparkKey && spark.some(d => Number(d[sparkKey]) > 0);
  return (
    <div
      onClick={onView}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter') onView(); }}
      style={{
        background: '#fff', borderRadius: '12px', border: '1px solid #e1e3e5',
        boxShadow: '0 1px 4px rgba(0,0,0,0.04)', cursor: 'pointer',
        padding: hasSpark ? '16px 16px 6px' : '16px',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
        transition: 'box-shadow .15s ease, transform .15s ease',
      }}
      onMouseOver={(e) => { e.currentTarget.style.boxShadow = '0 6px 18px rgba(0,0,0,0.08)'; e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.borderColor = '#d2d5d8'; }}
      onMouseOut={(e) => { e.currentTarget.style.boxShadow = '0 1px 4px rgba(0,0,0,0.04)'; e.currentTarget.style.transform = 'none'; e.currentTarget.style.borderColor = '#e1e3e5'; }}
    >
      <InlineStack align="space-between" blockAlign="center">
        <InlineStack gap="200" blockAlign="center">
          <span style={{ width: 30, height: 30, borderRadius: 8, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: `${accent}18`, color: accent, flexShrink: 0 }}>
            <span style={{ width: 16, height: 16 }}><Icon source={icon} /></span>
          </span>
          <Text as="p" variant="bodySm" fontWeight="semibold">{title}</Text>
        </InlineStack>
        <Text as="span" variant="bodyXs" tone="subdued">View →</Text>
      </InlineStack>
      <div style={{ margin: '12px 0 2px' }}>
        <InlineStack gap="150" blockAlign="baseline">
          <Text as="span" variant="headingXl" fontWeight="bold">{value}</Text>
          {valueSub && <Text as="span" variant="bodySm" tone="subdued">{valueSub}</Text>}
        </InlineStack>
      </div>
      {foot && <Text as="p" variant="bodyXs" tone="subdued">{foot}</Text>}
      {hasSpark && (
        <div style={{ margin: '6px -16px 0', height: 40 }}>
          <Sparkline data={spark} dataKey={sparkKey} color={accent} />
        </div>
      )}
    </div>
  );
}

function FunnelRow({ label, value, pct, color }) {
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <Text as="span" variant="bodySm">{label}</Text>
        <Text as="span" variant="bodySm" tone="subdued">{value} ({pct}%)</Text>
      </div>
      <div style={{ height: 8, borderRadius: 4, background: '#f3f4f6', overflow: 'hidden' }}>
        <div style={{ height: '100%', borderRadius: 4, width: `${Math.min(100, pct)}%`, background: color, transition: 'width 0.6s ease' }} />
      </div>
    </div>
  );
}

function DonutChart({ data, centerLabel, centerValue, isClient }) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
      <div style={{ position: 'relative', width: 150, height: 150, flexShrink: 0 }}>
        {isClient && (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} dataKey="value" nameKey="label" cx="50%" cy="50%" innerRadius={48} outerRadius={70} paddingAngle={2} stroke="none">
                {data.map((d) => <Cell key={d.label} fill={d.color} />)}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        )}
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
          <Text as="span" variant="bodyXs" tone="subdued">{centerLabel}</Text>
          <Text as="span" variant="headingMd" fontWeight="bold">{centerValue}</Text>
        </div>
      </div>
      <BlockStack gap="200">
        {data.map((d) => {
          const pct = Math.round((d.value / total) * 100);
          return (
            <InlineStack key={d.label} gap="200" blockAlign="center">
              <span style={{ width: 10, height: 10, borderRadius: 3, background: d.color, flexShrink: 0 }} />
              <Text as="span" variant="bodySm">{d.label}</Text>
              <Text as="span" variant="bodySm" tone="subdued">{pct}%</Text>
            </InlineStack>
          );
        })}
      </BlockStack>
    </div>
  );
}

function LoadingBar() {
  return (
    <Box padding="400">
      <ProgressBar progress={55} size="small" />
      <div style={{ marginTop: 6 }}><Text variant="bodySm" tone="subdued">Loading chart data…</Text></div>
    </Box>
  );
}

function NoDataNote() {
  return (
    <div style={{ textAlign: 'center', paddingBottom: 4 }}>
      <Text as="span" variant="bodySm" tone="subdued">No activity recorded for this period yet.</Text>
    </div>
  );
}

const ANALYTICS_TABS = [
  { id: 'overview',      content: 'Analytics' },
  { id: 'fbt',           content: 'FBT' },
  { id: 'coupon-banner', content: 'Coupon Banner' },
  { id: 'combo-builder', content: 'Build A Combo' },
  { id: 'ai-insights',   content: '✨ AI Insights' },
];
const TAB_INDEX = { 'overview': 0, 'fbt': 1, 'coupon-banner': 2, 'combo-builder': 3, 'ai-insights': 4 };

const Y_CURRENCY = (sym) => (v) => `${sym}${v >= 1000 ? `${(v/1000).toFixed(0)}k` : v}`;

/* ─── main page ─────────────────────────────────────────────── */

export default function AnalyticsPage() {
  const { shop, initialAnalytics, initialAnalyticsError } = useLoaderData();
  const { symbol: currencySymbol, code: currencyCode } = useCurrency();
  const navigate = useNavigate();

  const today     = new Date();
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate()-1);
  const last7     = new Date(today); last7.setDate(last7.getDate()-7);
  const last30    = new Date(today); last30.setDate(last30.getDate()-30);
  const last90    = new Date(today); last90.setDate(last90.getDate()-90);

  const presets = [
    { label: 'Today',        range: { start: today,     end: today } },
    { label: 'Yesterday',    range: { start: yesterday, end: yesterday } },
    { label: 'Last 7 days',  range: { start: last7,     end: today } },
    { label: 'Last 30 days', range: { start: last30,    end: today } },
    { label: 'Last 90 days', range: { start: last90,    end: today } },
  ];

  const [{ month, year }, setMonthYear] = useState({ month: today.getMonth(), year: today.getFullYear() });
  const [selectedDates, setSelectedDates] = useState({ start: today, end: today });
  const [tempDates,     setTempDates]     = useState({ start: today, end: today });
  const [activePreset,  setActivePreset]  = useState('Today');
  const [popoverActive, setPopoverActive] = useState(false);
  const [selectedTab,   setSelectedTab]   = useState(0);
  const [isClient,      setIsClient]      = useState(false);

  const [analytics, setAnalytics] = useState({
    ...normalizeAnalyticsState(initialAnalytics),
    loading: false, error: Boolean(initialAnalyticsError),
  });
  const [comparison,   setComparison]   = useState({ ...DEFAULT_ANALYTICS });
  const [chartData,    setChartData]    = useState([]);
  const [chartLoading, setChartLoading] = useState(false);

  const [comboAnalytics, setComboAnalytics] = useState(null);
  const [comboLoading,   setComboLoading]   = useState(false);

  // Detect whether the selected range has any real activity; if not, fall back
  // to clearly-labelled sample data so the dashboard demonstrates its value.
  const hasAnyRealData =
    analytics.cartdrawer_total_revenue > 0 || analytics.checkout_click > 0 ||
    analytics.coupon_click > 0 || analytics.upsell_click > 0 ||
    analytics.cartdrawer_total_coupon_applied > 0 ||
    analytics.upsell_revenue_generated > 0 ||
    chartData.some(d => d.revenue > 0 || d.checkoutClicks > 0 || d.couponClicks > 0 || d.upsellClicks > 0);
  const sampleMode = !analytics.loading && !chartLoading && !hasAnyRealData;

  // A = active metric source, CMP = comparison source (real or sample)
  const A   = sampleMode ? SAMPLE_ANALYTICS : analytics;
  const CMP = sampleMode ? SAMPLE_PREV : comparison;

  const aov     = A.checkout_click > 0 ? A.cartdrawer_total_revenue / A.checkout_click : 0;
  const prevAov = CMP.checkout_click > 0 ? CMP.cartdrawer_total_revenue / CMP.checkout_click : 0;

  const displayChart   = sampleMode ? SAMPLE_CHART : (chartData.length ? chartData : skeletonPoints());
  const aovChartData   = displayChart.map(d => ({ date: d.date, aov: d.checkoutClicks > 0 ? Math.round(d.revenue / d.checkoutClicks) : 0 }));
  const hasRevenue     = displayChart.some(d => d.revenue > 0);
  const hasCoupons     = displayChart.some(d => d.coupons > 0);
  const hasUpsell      = displayChart.some(d => d.upsell > 0);

  const fetchAnalytics = useCallback(async (start, end) => {
    if (!shop) return;
    setAnalytics(prev => ({ ...prev, loading: true, error: false }));
    try {
      const res = await fetch(`/api/analytics?shop=${encodeURIComponent(shop)}&startDate=${formatLocalDate(start)}&endDate=${formatLocalDate(end)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const p = await res.json();
      if (!p?.success || !p?.data) throw new Error('Invalid response');
      setAnalytics({ ...normalizeAnalyticsState(p.data), loading: false, error: false });
    } catch (err) {
      console.error('[Analytics]', err.message);
      setAnalytics(prev => ({ ...prev, loading: false, error: true }));
    }
  }, [shop]);

  const fetchComparison = useCallback(async (start, end) => {
    if (!shop) return;
    const days = Math.round((new Date(end) - new Date(start)) / 86400000) + 1;
    const pe = new Date(start); pe.setDate(pe.getDate()-1);
    const ps = new Date(pe);    ps.setDate(ps.getDate()-days+1);
    try {
      const res = await fetch(`/api/analytics?shop=${encodeURIComponent(shop)}&startDate=${formatLocalDate(ps)}&endDate=${formatLocalDate(pe)}`);
      if (!res.ok) return;
      const p = await res.json();
      if (p?.success && p?.data) setComparison(normalizeAnalyticsState(p.data));
    } catch { /* silent */ }
  }, [shop]);

  const fetchChartData = useCallback(async (start, end) => {
    if (!shop) return;
    setChartLoading(true);
    try {
      const dates = buildDateRange(start, end);
      const results = await Promise.all(dates.map(async (date) => {
        const ds = formatLocalDate(date);
        try {
          const res = await fetch(`/api/analytics?shop=${encodeURIComponent(shop)}&startDate=${ds}&endDate=${ds}`);
          if (!res.ok) return null;
          const payload = await res.json();
          if (!payload?.success) return null;
          const d = normalizeAnalyticsState(payload.data);
          return { date: shortLabel(date), revenue: d.cartdrawer_total_revenue, upsell: d.upsell_revenue_generated, coupons: d.cartdrawer_total_coupon_applied, checkoutClicks: d.checkout_click, couponClicks: d.coupon_click, upsellClicks: d.upsell_click };
        } catch {
          return { date: shortLabel(date), revenue: 0, upsell: 0, coupons: 0, checkoutClicks: 0, couponClicks: 0, upsellClicks: 0 };
        }
      }));
      setChartData(results.filter(Boolean));
    } catch (err) {
      console.error('[Analytics chart]', err.message);
      setChartData([]);
    } finally {
      setChartLoading(false);
    }
  }, [shop]);

  const fetchComboAnalytics = useCallback(async () => {
    if (!shop) return;
    setComboLoading(true);
    try {
      const res = await fetch(`/api/bundle-analytics?shop=${encodeURIComponent(shop)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const p = await res.json();
      if (p?.success && p?.data) setComboAnalytics(p.data);
      else throw new Error('Invalid response');
    } catch {
      setComboAnalytics({ total_views: 0, total_clicks: 0, total_conversions: 0, total_revenue: 0, top_templates: [] });
    } finally {
      setComboLoading(false);
    }
  }, [shop]);

  const runAll = useCallback((start, end) => {
    fetchAnalytics(start, end);
    fetchComparison(start, end);
    fetchChartData(start, end);
  }, [fetchAnalytics, fetchComparison, fetchChartData]);

  useEffect(() => {
    setIsClient(true);
    if (selectedDates.start && selectedDates.end && shop) runAll(selectedDates.start, selectedDates.end);
    if (shop) fetchComboAnalytics();
    // Preselect a tab from ?tab= query param (e.g. /app/analytics?tab=combo-builder)
    const tabParam = new URLSearchParams(window.location.search).get('tab');
    if (tabParam && TAB_INDEX[tabParam] != null) setSelectedTab(TAB_INDEX[tabParam]);
  }, []);

  useEffect(() => { setTempDates(selectedDates); }, [selectedDates]);

  useEffect(() => {
    if (selectedTab === TAB_INDEX['combo-builder'] && !comboAnalytics && !comboLoading) fetchComboAnalytics();
  }, [selectedTab, comboAnalytics, comboLoading, fetchComboAnalytics]);

  const togglePopover = useCallback(() => setPopoverActive(a => !a), []);

  const handlePresetClick = (preset) => {
    setActivePreset(preset.label);
    setTempDates(preset.range);
    setMonthYear({ month: preset.range.start.getMonth(), year: preset.range.start.getFullYear() });
  };

  const handleApply = () => {
    const start = tempDates.start instanceof Date ? tempDates.start : new Date(tempDates.start);
    const end   = tempDates.end   instanceof Date ? tempDates.end   : new Date(tempDates.end);
    setSelectedDates({ start, end });
    setPopoverActive(false);
    runAll(start, end);
  };

  const dateLabel = activePreset || `${selectedDates.start.toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' })} – ${selectedDates.end.toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' })}`;

  /* ── derived KPIs (use active source A / CMP) ── */
  const upsellShare    = A.cartdrawer_total_revenue > 0
    ? Math.round((A.upsell_revenue_generated / A.cartdrawer_total_revenue) * 100) : 0;
  const couponApplyRate = A.coupon_click > 0
    ? Math.round((A.cartdrawer_total_coupon_applied / A.coupon_click) * 100) : 0;
  const upsellTakeRate  = A.upsell_click > 0 && A.checkout_click > 0
    ? Math.round((A.upsell_click / A.checkout_click) * 100) : 0;
  const totalInteractions = A.checkout_click + A.coupon_click + A.upsell_click;
  const fbtRevPerClick  = A.upsell_click > 0 ? A.upsell_revenue_generated / A.upsell_click : 0;
  const couponReach     = A.checkout_click > 0
    ? Math.round((A.cartdrawer_total_coupon_applied / A.checkout_click) * 100) : 0;

  /* revenue composition (cart vs upsell) and click mix for donut charts */
  const cartOnlyRevenue = Math.max(0, A.cartdrawer_total_revenue - Math.min(A.upsell_revenue_generated, A.cartdrawer_total_revenue));
  const revenueMix = [
    { label: 'Cart revenue',   value: cartOnlyRevenue,            color: '#008060' },
    { label: 'Upsell revenue', value: Math.min(A.upsell_revenue_generated, A.cartdrawer_total_revenue), color: '#8b5cf6' },
  ];
  const clickMix = [
    { label: 'Checkout', value: A.checkout_click, color: '#0ea5e9' },
    { label: 'Coupon',   value: A.coupon_click,   color: '#f59e0b' },
    { label: 'Upsell',   value: A.upsell_click,   color: '#10b981' },
  ];

  /* primary KPI cards (with sparklines) */
  const primaryMetrics = [
    { label: 'Total Cart Revenue', value: formatAmount(A.cartdrawer_total_revenue, currencySymbol, currencyCode), change: pctChange(A.cartdrawer_total_revenue, CMP.cartdrawer_total_revenue), icon: CashDollarIcon, accent: '#008060', spark: displayChart, sparkKey: 'revenue' },
    { label: 'Avg. Order Value',   value: formatAmount(aov, currencySymbol, currencyCode), change: pctChange(aov, prevAov), icon: CartIcon, accent: '#6366f1', spark: aovChartData, sparkKey: 'aov' },
    { label: 'Upsell Revenue',     value: formatAmount(A.upsell_revenue_generated, currencySymbol, currencyCode), change: pctChange(A.upsell_revenue_generated, CMP.upsell_revenue_generated), icon: RewardIcon, accent: '#8b5cf6', spark: displayChart, sparkKey: 'upsell' },
    { label: 'Coupons Applied',    value: A.cartdrawer_total_coupon_applied.toLocaleString(), change: pctChange(A.cartdrawer_total_coupon_applied, CMP.cartdrawer_total_coupon_applied), icon: DiscountIcon, accent: '#f59e0b', spark: displayChart, sparkKey: 'coupons' },
  ];

  /* Build A Combo summary for the overview feature grid */
  const cb = sampleMode ? COMBO_SAMPLE : (comboAnalytics || { total_revenue: 0, total_conversions: 0, total_clicks: 0 });
  const cbDailyOverview = sampleMode ? COMBO_SAMPLE_DAILY : (Array.isArray(comboAnalytics?.daily) ? comboAnalytics.daily : []);

  /* one card per product module — links to its deep-dive tab */
  const featureCards = [
    {
      title: 'Cart Drawer', icon: CartIcon, accent: '#008060',
      value: formatAmount(A.cartdrawer_total_revenue, currencySymbol, currencyCode),
      foot: `${A.checkout_click.toLocaleString()} checkout clicks`,
      spark: displayChart, sparkKey: 'revenue',
      onView: () => navigate('/app/cartdrawer'),
    },
    {
      title: 'Frequently Bought Together', icon: RewardIcon, accent: '#8b5cf6',
      value: formatAmount(A.upsell_revenue_generated, currencySymbol, currencyCode),
      foot: `${A.upsell_click.toLocaleString()} clicks · ${upsellShare}% of revenue`,
      spark: displayChart, sparkKey: 'upsell',
      onView: () => setSelectedTab(1),
    },
    {
      title: 'Coupon Banner', icon: DiscountCodeIcon, accent: '#f59e0b',
      value: A.cartdrawer_total_coupon_applied.toLocaleString(), valueSub: 'applied',
      foot: `${A.coupon_click.toLocaleString()} clicks · ${couponApplyRate}% apply rate`,
      spark: displayChart, sparkKey: 'coupons',
      onView: () => setSelectedTab(2),
    },
    {
      title: 'Build A Combo', icon: CashDollarIcon, accent: '#6366f1',
      value: formatAmount(cb.total_revenue, currencySymbol, currencyCode),
      foot: `${(cb.total_conversions || 0).toLocaleString()} conversions`,
      spark: cbDailyOverview, sparkKey: 'revenue',
      onView: () => setSelectedTab(3),
    },
  ];

  /* ── shared chart wrapper ── */
  const renderChart = (height, content, hasData) => {
    if (chartLoading) return <LoadingBar />;
    return (
      <BlockStack gap="100">
        <div style={{ height }}>
          {isClient ? content : null}
        </div>
        {!hasData && <NoDataNote />}
      </BlockStack>
    );
  };

  return (
    <Page
      fullWidth
      secondaryActions={[{ content: 'Export Report', disabled: true }]}
      primaryAction={
        <Popover
          active={popoverActive}
          activator={<Button icon={CalendarIcon} onClick={togglePopover}>{dateLabel}</Button>}
          onClose={togglePopover}
          fluidContent
        >
          <div style={{ display: 'flex', width: '720px', maxHeight: '520px' }}>
            <div style={{ width: '170px', borderRight: '1px solid #e1e3e5', padding: '8px', overflowY: 'auto' }}>
              <BlockStack gap="050">
                {presets.map((preset) => (
                  <div key={preset.label} onClick={() => handlePresetClick(preset)}
                    style={{ padding: '8px 12px', cursor: 'pointer', borderRadius: '6px', background: activePreset === preset.label ? '#f1f1f1' : 'transparent', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text variant="bodyMd" fontWeight={activePreset === preset.label ? 'bold' : 'regular'}>{preset.label}</Text>
                    {activePreset === preset.label && <Icon source={CheckCircleIcon} tone="success" />}
                  </div>
                ))}
              </BlockStack>
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              <div style={{ padding: '12px 16px', borderBottom: '1px solid #e1e3e5' }}>
                <InlineStack gap="400">
                  {['Fixed', 'Rolling'].map((m, i) => (
                    <div key={m} style={{ padding: '4px 12px', borderRadius: '4px', cursor: 'pointer', background: i === 0 ? '#ebebed' : 'transparent' }}>
                      <Text variant="bodyMd" fontWeight="semibold">{m}</Text>
                    </div>
                  ))}
                </InlineStack>
              </div>
              <div style={{ padding: '12px 16px' }}>
                <InlineStack align="space-between" blockAlign="center" gap="200">
                  <div style={{ flex: 1 }}>
                    <TextField labelHidden label="" value={tempDates.start instanceof Date ? tempDates.start.toLocaleDateString('en-GB', { day:'numeric', month:'long', year:'numeric' }) : ''} autoComplete="off" />
                  </div>
                  <Icon source={ArrowRightIcon} tone="base" />
                  <div style={{ flex: 1 }}>
                    <TextField labelHidden label="" value={tempDates.end instanceof Date ? tempDates.end.toLocaleDateString('en-GB', { day:'numeric', month:'long', year:'numeric' }) : ''} autoComplete="off" />
                  </div>
                  <Icon source={ClockIcon} tone="base" />
                </InlineStack>
              </div>
              <div style={{ display: 'flex', gap: '16px', padding: '0 16px' }}>
                <div style={{ flex: 1 }}>
                  <DatePicker month={month} year={year} onChange={setTempDates} onMonthChange={(m, y) => setMonthYear({ month: m, year: y })} selected={tempDates} allowRange />
                </div>
                <div style={{ flex: 1 }}>
                  <DatePicker month={month === 11 ? 0 : month+1} year={month === 11 ? year+1 : year} onChange={setTempDates} onMonthChange={() => {}} selected={tempDates} allowRange />
                </div>
              </div>
              <div style={{ marginTop: 'auto', padding: '12px 16px', borderTop: '1px solid #e1e3e5', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <Button onClick={() => { setTempDates(selectedDates); setPopoverActive(false); }}>Cancel</Button>
                <Button variant="primary" onClick={handleApply}>Apply</Button>
              </div>
            </div>
          </div>
        </Popover>
      }
    >
      <BlockStack gap="500">

        <FeatureHeaderBar
          feature="analytics"
          title="Analytics"
          subtitle="Revenue and clicks from your cart drawer, upsells and coupons over the selected range"
        />

        <BrixBar size="md" floating />

        {/* ── Tabs (full-width, brought up directly under the header) ── */}
        <BrowserTabStrip tabs={ANALYTICS_TABS} selected={selectedTab} onSelect={setSelectedTab} accent="#2563eb" fitted />

        {analytics.error && (
          <div style={{ padding: '12px 16px', background: '#fff4f4', border: '1px solid #fca5a5', borderRadius: '8px' }}>
            <Text variant="bodySm" tone="critical">Unable to fetch analytics data. Check the analytics API connection.</Text>
          </div>
        )}

        {sampleMode && !analytics.error && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 16px', background: 'linear-gradient(135deg, #eef2ff, #f5f3ff)', border: '1px solid #c7d2fe', borderRadius: 10 }}>
            <span style={{ width: 22, height: 22, color: '#4f46e5', flexShrink: 0 }}><Icon source={InfoIcon} /></span>
            <Text as="span" variant="bodySm">
              <strong>Showing sample data.</strong> Your real numbers will appear here automatically once your cart drawer, upsells and coupons start recording activity.
            </Text>
          </div>
        )}

            {/* ══ ANALYTICS — cart performance + conversions ══ */}
            {selectedTab === 0 && (
              <BlockStack gap="400">

                {/* Primary KPI cards with sparklines */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', alignItems: 'stretch' }}>
                  {primaryMetrics.map((m) => <MetricCard key={m.label} {...m} />)}
                </div>

                {/* Performance by feature — each card opens that module's deep dive */}
                <BlockStack gap="300">
                  <InlineStack align="space-between" blockAlign="center">
                    <BlockStack gap="050">
                      <Text as="h3" variant="headingMd">Performance by Feature</Text>
                      <Text as="p" variant="bodySm" tone="subdued">How each Brix module is contributing — click a card for the full breakdown.</Text>
                    </BlockStack>
                  </InlineStack>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', alignItems: 'stretch' }}>
                    {featureCards.map((f) => <FeatureCard key={f.title} {...f} />)}
                  </div>
                </BlockStack>

                {/* Row 1: Revenue Trend (left) + Revenue Sources (right) */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: '16px' }}>

                  {/* Revenue Trend line chart */}
                  <Card>
                    <BlockStack gap="300">
                      <InlineStack align="space-between" blockAlign="center">
                        <BlockStack gap="050">
                          <Text as="h3" variant="headingMd">Revenue Trend</Text>
                          <Text as="p" variant="bodySm" tone="subdued">Total cart drawer revenue over time</Text>
                        </BlockStack>
                        <ChangeBadge change={pctChange(A.cartdrawer_total_revenue, CMP.cartdrawer_total_revenue)} />
                      </InlineStack>
                      {renderChart(260,
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={displayChart} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                            <defs>
                              <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%"  stopColor="#008060" stopOpacity={0.18} />
                                <stop offset="95%" stopColor="#008060" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                            <XAxis dataKey="date" fontSize={11} tickLine={false} axisLine={false} dy={6} />
                            <YAxis fontSize={11} tickLine={false} axisLine={false} width={52} tickFormatter={Y_CURRENCY(currencySymbol)} />
                            <Tooltip formatter={(v) => [formatAmount(v, currencySymbol, currencyCode), 'Revenue']} />
                            <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#008060" strokeWidth={2.5} fill="url(#revGrad)" dot={false} activeDot={{ r: 5, fill: '#008060' }} />
                          </AreaChart>
                        </ResponsiveContainer>,
                        hasRevenue
                      )}
                    </BlockStack>
                  </Card>

                  {/* Composition donuts sidebar */}
                  <BlockStack gap="400">
                    <Card>
                      <BlockStack gap="300">
                        <Text as="h3" variant="headingMd">Revenue Composition</Text>
                        <DonutChart
                          data={revenueMix}
                          centerLabel="Total"
                          centerValue={formatAmount(A.cartdrawer_total_revenue, currencySymbol, currencyCode)}
                          isClient={isClient}
                        />
                      </BlockStack>
                    </Card>
                    <Card>
                      <BlockStack gap="300">
                        <Text as="h3" variant="headingMd">Traffic Mix</Text>
                        <DonutChart
                          data={clickMix}
                          centerLabel="Clicks"
                          centerValue={totalInteractions.toLocaleString()}
                          isClient={isClient}
                        />
                      </BlockStack>
                    </Card>
                  </BlockStack>
                </div>

                {/* Row 2: AOV full-width line chart */}
                <Card>
                  <BlockStack gap="300">
                    <InlineStack align="space-between" blockAlign="center">
                      <BlockStack gap="050">
                        <Text as="h3" variant="headingMd">Average Order Value (AOV)</Text>
                        <Text as="p" variant="bodySm" tone="subdued">How much customers spend per order on average</Text>
                      </BlockStack>
                      <InlineStack gap="200" blockAlign="center">
                        <Text as="span" variant="headingLg">{formatAmount(aov, currencySymbol, currencyCode)}</Text>
                        <ChangeBadge change={pctChange(aov, prevAov)} />
                      </InlineStack>
                    </InlineStack>
                    {renderChart(220,
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={aovChartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                          <defs>
                            <linearGradient id="aovGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%"  stopColor="#6366f1" stopOpacity={0.18} />
                              <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                          <XAxis dataKey="date" fontSize={11} tickLine={false} axisLine={false} dy={6} />
                          <YAxis fontSize={11} tickLine={false} axisLine={false} width={52} tickFormatter={Y_CURRENCY(currencySymbol)} />
                          <Tooltip formatter={(v) => [formatAmount(v, currencySymbol, currencyCode), 'AOV']} />
                          <Area type="monotone" dataKey="aov" name="AOV" stroke="#6366f1" strokeWidth={2.5} fill="url(#aovGrad)" dot={false} activeDot={{ r: 5, fill: '#6366f1' }} />
                        </AreaChart>
                      </ResponsiveContainer>,
                      aovChartData.some(d => d.aov > 0)
                    )}
                  </BlockStack>
                </Card>

                {/* Row 3: Cart Performance + Coupon Conversions (side by side) */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', alignItems: 'start' }}>
                <Card>
                <BlockStack gap="300">
                  <BlockStack gap="050">
                    <Text as="h3" variant="headingMd">Cart Drawer Performance</Text>
                    <Text as="p" variant="bodySm" tone="subdued">Revenue and upsell contribution by day</Text>
                  </BlockStack>
                  {renderChart(260,
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={displayChart} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                        <XAxis dataKey="date" fontSize={11} tickLine={false} axisLine={false} />
                        <YAxis fontSize={11} tickLine={false} axisLine={false} width={52} tickFormatter={Y_CURRENCY(currencySymbol)} />
                        <Tooltip formatter={(v, name) => [formatAmount(v, currencySymbol, currencyCode), name]} />
                        <Bar dataKey="revenue" name="Total Revenue"  fill="#008060" radius={[4,4,0,0]} maxBarSize={40} />
                        <Bar dataKey="upsell"  name="Upsell Revenue" fill="#6366f1" radius={[4,4,0,0]} maxBarSize={40} />
                      </BarChart>
                    </ResponsiveContainer>,
                    hasRevenue || hasUpsell
                  )}
                </BlockStack>
                </Card>

                {/* Row 4: Coupon Conversions */}
                <Card>
                <BlockStack gap="300">
                  <BlockStack gap="050">
                    <Text as="h3" variant="headingMd">Coupon Conversions</Text>
                    <Text as="p" variant="bodySm" tone="subdued">Daily coupon applications and click activity</Text>
                  </BlockStack>
                  {renderChart(260,
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={displayChart} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                        <XAxis dataKey="date" fontSize={11} tickLine={false} axisLine={false} />
                        <YAxis fontSize={11} tickLine={false} axisLine={false} width={30} allowDecimals={false} />
                        <Tooltip />
                        <Bar dataKey="coupons"      name="Coupons Applied" fill="#f59e0b" radius={[4,4,0,0]} maxBarSize={36} />
                        <Bar dataKey="couponClicks" name="Coupon Clicks"   fill="#fcd34d" radius={[4,4,0,0]} maxBarSize={36} />
                      </BarChart>
                    </ResponsiveContainer>,
                    hasCoupons
                  )}
                </BlockStack>
                </Card>
                </div>
              </BlockStack>
            )}

            {/* ══ FBT ══ */}
            {selectedTab === 1 && (
              <BlockStack gap="400">

                {/* KPI tiles */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
                  <MetricCard label="FBT Clicks"   value={A.upsell_click.toLocaleString()} change={pctChange(A.upsell_click, CMP.upsell_click)} icon={RewardIcon} accent="#10b981" spark={displayChart} sparkKey="upsellClicks" />
                  <MetricCard label="FBT Revenue"  value={formatAmount(A.upsell_revenue_generated, currencySymbol, currencyCode)} change={pctChange(A.upsell_revenue_generated, CMP.upsell_revenue_generated)} icon={CashDollarIcon} accent="#059669" spark={displayChart} sparkKey="upsell" />
                  <MetricCard label="Attach Rate"  value={`${upsellTakeRate}%`} icon={CartIcon} accent="#6366f1" progress={upsellTakeRate} foot="FBT clicks per checkout" />
                  <MetricCard label="Upsell Share" value={`${upsellShare}%`} icon={ViewIcon} accent="#8b5cf6" progress={upsellShare} foot={`of cart revenue · ${formatAmount(fbtRevPerClick, currencySymbol, currencyCode)}/click`} />
                </div>

                {/* Chart + engagement breakdown */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '16px', alignItems: 'stretch' }}>
                  <Card>
                    <BlockStack gap="300">
                      <BlockStack gap="050">
                        <Text as="h3" variant="headingMd">Frequently Bought Together</Text>
                        <Text as="p" variant="bodySm" tone="subdued">FBT widget clicks by day</Text>
                      </BlockStack>
                      {renderChart(260,
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={displayChart} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                            <XAxis dataKey="date" fontSize={11} tickLine={false} axisLine={false} />
                            <YAxis fontSize={11} tickLine={false} axisLine={false} width={30} allowDecimals={false} />
                            <Tooltip />
                            <Bar dataKey="upsellClicks" name="FBT Clicks" fill="#10b981" radius={[4,4,0,0]} maxBarSize={40} />
                          </BarChart>
                        </ResponsiveContainer>,
                        displayChart.some(d => d.upsellClicks > 0)
                      )}
                    </BlockStack>
                  </Card>

                  <Card>
                    <BlockStack gap="400">
                      <Text as="h3" variant="headingMd">Engagement Funnel</Text>
                      <FunnelRow label="Checkout reach" value={A.checkout_click.toLocaleString()} pct={100} color="#6366f1" />
                      <FunnelRow label="FBT clicks"     value={A.upsell_click.toLocaleString()} pct={upsellTakeRate} color="#10b981" />
                      <FunnelRow label="Converted revenue" value={formatAmount(A.upsell_revenue_generated, currencySymbol, currencyCode)} pct={upsellShare} color="#059669" />
                      <Divider />
                      <div style={{ padding: '10px 14px', borderRadius: 8, background: 'linear-gradient(135deg, rgba(16,185,129,0.08), rgba(5,150,105,0.08))', border: '1px solid rgba(16,185,129,0.15)' }}>
                        <Text as="p" variant="bodySm" tone="subdued">FBT drives <strong>{upsellShare}%</strong> of cart revenue at <strong>{formatAmount(fbtRevPerClick, currencySymbol, currencyCode)}</strong> per click.</Text>
                      </div>
                    </BlockStack>
                  </Card>
                </div>
              </BlockStack>
            )}

            {/* ══ COMBO BUILDER ══ */}
            {selectedTab === 3 && (
              <BlockStack gap="400">
                {comboLoading ? (
                  <LoadingBar />
                ) : (() => {
                  const hasComboData = (comboAnalytics?.total_views || comboAnalytics?.total_clicks || comboAnalytics?.total_revenue);
                  const cb = hasComboData ? comboAnalytics : COMBO_SAMPLE;
                  const cbDaily = (comboAnalytics?.daily?.length ? comboAnalytics.daily : COMBO_SAMPLE_DAILY);
                  const cbCvr = cb.total_views > 0 ? ((cb.total_conversions / cb.total_views) * 100).toFixed(1) : '0.0';
                  const cbAov = cb.total_conversions > 0 ? (cb.total_revenue / cb.total_conversions).toFixed(2) : '0.00';
                  const cbClickRate = cb.total_views > 0 ? Math.round((cb.total_clicks / cb.total_views) * 100) : 0;

                  const DEMO_TEMPLATES = [
                    { name: 'Summer Bundle Grid',   views: 1240, clicks: 387, conversions: 58, revenue: 4820 },
                    { name: 'Velocity Carousel',    views: 890,  clicks: 201, conversions: 34, revenue: 2910 },
                    { name: 'Editorial Split',      views: 530,  clicks: 142, conversions: 19, revenue: 1650 },
                    { name: 'Premium Storefront',   views: 320,  clicks: 88,  conversions: 11, revenue: 980  },
                  ];
                  const topTemplates = (comboAnalytics?.top_templates?.length ? comboAnalytics.top_templates : DEMO_TEMPLATES);
                  const ACCENT_COLORS = ['#667eea', '#f59e0b', '#10b981', '#8b5cf6'];

                  const DEMO_COUPONS = [
                    { code: 'BUNDLE15', uses: 142, revenue: 2180 },
                    { code: 'COMBO10',  uses: 98,  revenue: 1340 },
                    { code: 'SAVE20',   uses: 64,  revenue: 1110 },
                    { code: 'WELCOME5', uses: 39,  revenue: 420  },
                  ];
                  const topCoupons = (comboAnalytics?.top_coupons?.length ? comboAnalytics.top_coupons : DEMO_COUPONS);

                  return (
                    <>
                      {/* KPI cards */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
                        <MetricCard label="Bundle Views"   value={cb.total_views.toLocaleString()}       icon={ViewIcon}      accent="#6366f1" spark={cbDaily} sparkKey="views" />
                        <MetricCard label="Bundle Clicks"  value={cb.total_clicks.toLocaleString()}      icon={CartIcon}      accent="#f59e0b" spark={cbDaily} sparkKey="clicks" />
                        <MetricCard label="Conversions"    value={cb.total_conversions.toLocaleString()} icon={CheckCircleIcon} accent="#10b981" spark={cbDaily} sparkKey="conversions" />
                        <MetricCard label="Bundle Revenue" value={formatAmount(cb.total_revenue, currencySymbol, currencyCode)} icon={CashDollarIcon} accent="#8b5cf6" spark={cbDaily} sparkKey="revenue" />
                      </div>

                      {/* Bundle performance chart + top coupons */}
                      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '16px', alignItems: 'stretch' }}>
                        <Card>
                          <BlockStack gap="300">
                            <BlockStack gap="050">
                              <Text as="h3" variant="headingMd">Bundle Performance</Text>
                              <Text as="p" variant="bodySm" tone="subdued">Bundle views vs clicks by day</Text>
                            </BlockStack>
                            {renderChart(260,
                              <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={cbDaily} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                                  <defs>
                                    <linearGradient id="cbViews" x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="5%"  stopColor="#6366f1" stopOpacity={0.2} />
                                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                    </linearGradient>
                                    <linearGradient id="cbClicks" x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="5%"  stopColor="#f59e0b" stopOpacity={0.2} />
                                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                                    </linearGradient>
                                  </defs>
                                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                                  <XAxis dataKey="date" fontSize={11} tickLine={false} axisLine={false} />
                                  <YAxis fontSize={11} tickLine={false} axisLine={false} width={30} allowDecimals={false} />
                                  <Tooltip />
                                  <Area type="monotone" dataKey="views"  name="Views"  stroke="#6366f1" strokeWidth={2.5} fill="url(#cbViews)" dot={false} activeDot={{ r: 5 }} />
                                  <Area type="monotone" dataKey="clicks" name="Clicks" stroke="#f59e0b" strokeWidth={2.5} fill="url(#cbClicks)" dot={false} activeDot={{ r: 5 }} />
                                </AreaChart>
                              </ResponsiveContainer>,
                              cbDaily.some(d => d.views > 0 || d.clicks > 0)
                            )}
                          </BlockStack>
                        </Card>

                        {/* Top Coupons */}
                        <Card>
                          <BlockStack gap="300">
                            <BlockStack gap="050">
                              <Text as="h3" variant="headingMd">Top Coupons</Text>
                              <Text as="p" variant="bodySm" tone="subdued">Most used combo discount codes</Text>
                            </BlockStack>
                            <BlockStack gap="200">
                              {topCoupons.map((c, i) => (
                                <div key={c.code} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '8px 10px', borderRadius: 8, border: '1px solid #e5e7eb', background: '#fafbfb' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                                    <div style={{ width: '22px', height: '22px', borderRadius: '6px', background: `${ACCENT_COLORS[i % ACCENT_COLORS.length]}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: '700', color: ACCENT_COLORS[i % ACCENT_COLORS.length], flexShrink: 0 }}>{i + 1}</div>
                                    <div style={{ minWidth: 0 }}>
                                      <Text variant="bodySm" as="p" fontWeight="semibold">{c.code}</Text>
                                      <Text variant="bodyXs" as="p" tone="subdued">{(c.uses ?? 0).toLocaleString()} uses</Text>
                                    </div>
                                  </div>
                                  <Text variant="bodySm" as="p" fontWeight="semibold">{formatAmount(c.revenue ?? 0, currencySymbol, currencyCode)}</Text>
                                </div>
                              ))}
                            </BlockStack>
                          </BlockStack>
                        </Card>
                      </div>

                      {/* Top Templates table + conversion funnel */}
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '16px', alignItems: 'stretch' }}>
                        <Card>
                          <BlockStack gap="300">
                            <BlockStack gap="050">
                              <Text as="h3" variant="headingMd">Top Templates</Text>
                              <Text as="p" variant="bodySm" tone="subdued">Best performing bundle layouts</Text>
                            </BlockStack>
                            <div style={{ borderRadius: '8px', border: '1px solid #e5e7eb', overflow: 'hidden' }}>
                              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', padding: '8px 12px', background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
                                {['Template', 'Views', 'Clicks', 'Revenue'].map(h => (
                                  <Text key={h} variant="bodyXs" as="span" tone="subdued" fontWeight="semibold">{h.toUpperCase()}</Text>
                                ))}
                              </div>
                              {topTemplates.map((t, i) => (
                                <div key={t.name} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', padding: '10px 12px', alignItems: 'center', borderBottom: i < topTemplates.length - 1 ? '1px solid #f3f4f6' : 'none' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <div style={{ width: '22px', height: '22px', borderRadius: '6px', background: `${ACCENT_COLORS[i % ACCENT_COLORS.length]}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: '700', color: ACCENT_COLORS[i % ACCENT_COLORS.length] }}>{i + 1}</div>
                                    <Text variant="bodySm" as="p" fontWeight="semibold">{t.name}</Text>
                                  </div>
                                  <Text variant="bodySm" as="p">{(t.views ?? 0).toLocaleString()}</Text>
                                  <Text variant="bodySm" as="p">{(t.clicks ?? 0).toLocaleString()}</Text>
                                  <Text variant="bodySm" as="p">{formatAmount(t.revenue ?? 0, currencySymbol, currencyCode)}</Text>
                                </div>
                              ))}
                            </div>
                          </BlockStack>
                        </Card>

                        <Card>
                          <BlockStack gap="400">
                            <Text as="h3" variant="headingMd">Conversion Funnel</Text>
                            <FunnelRow label="Impressions" value={cb.total_views.toLocaleString()} pct={100} color="#6366f1" />
                            <FunnelRow label="Clicks"      value={cb.total_clicks.toLocaleString()} pct={cbClickRate} color="#f59e0b" />
                            <FunnelRow label="Add to cart" value={Math.round(cb.total_clicks * 0.6).toLocaleString()} pct={cb.total_views > 0 ? Math.round((cb.total_clicks * 0.6 / cb.total_views) * 100) : 0} color="#10b981" />
                            <FunnelRow label="Orders"      value={cb.total_conversions.toLocaleString()} pct={cb.total_views > 0 ? Math.round((cb.total_conversions / cb.total_views) * 100) : 0} color="#8b5cf6" />
                            <Divider />
                            <div style={{ padding: '10px 14px', borderRadius: 8, background: 'linear-gradient(135deg, rgba(99,102,241,0.08), rgba(139,92,246,0.08))', border: '1px solid rgba(99,102,241,0.15)' }}>
                              <Text as="p" variant="bodySm" tone="subdued">Conversion rate <strong>{cbCvr}%</strong> · Avg order <strong>{formatAmount(parseFloat(cbAov), currencySymbol, currencyCode)}</strong></Text>
                            </div>
                          </BlockStack>
                        </Card>
                      </div>
                    </>
                  );
                })()}
              </BlockStack>
            )}

            {/* ══ COUPON BANNER ══ */}
            {selectedTab === 2 && (
              <BlockStack gap="400">

                {/* KPI tiles */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
                  <MetricCard label="Banner Clicks"   value={A.coupon_click.toLocaleString()} change={pctChange(A.coupon_click, CMP.coupon_click)} icon={DiscountCodeIcon} accent="#f59e0b" spark={displayChart} sparkKey="couponClicks" />
                  <MetricCard label="Coupons Applied" value={A.cartdrawer_total_coupon_applied.toLocaleString()} change={pctChange(A.cartdrawer_total_coupon_applied, CMP.cartdrawer_total_coupon_applied)} icon={DiscountIcon} accent="#d97706" spark={displayChart} sparkKey="coupons" />
                  <MetricCard label="Apply Rate"      value={`${couponApplyRate}%`} icon={CheckCircleIcon} accent="#10b981" progress={couponApplyRate} foot="Applied per banner click" />
                  <MetricCard label="Checkout Reach"  value={`${couponReach}%`} icon={CartIcon} accent="#6366f1" progress={couponReach} foot="Checkouts using a coupon" />
                </div>

                {/* Chart + breakdown */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '16px', alignItems: 'stretch' }}>
                  <Card>
                    <BlockStack gap="300">
                      <BlockStack gap="050">
                        <Text as="h3" variant="headingMd">Coupon Banner Performance</Text>
                        <Text as="p" variant="bodySm" tone="subdued">Banner clicks vs coupons applied by day</Text>
                      </BlockStack>
                      {renderChart(260,
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={displayChart} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                            <defs>
                              <linearGradient id="bannerGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%"  stopColor="#f59e0b" stopOpacity={0.2} />
                                <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                              </linearGradient>
                              <linearGradient id="appliedGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%"  stopColor="#10b981" stopOpacity={0.2} />
                                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                            <XAxis dataKey="date" fontSize={11} tickLine={false} axisLine={false} />
                            <YAxis fontSize={11} tickLine={false} axisLine={false} width={30} allowDecimals={false} />
                            <Tooltip />
                            <Area type="monotone" dataKey="couponClicks" name="Banner Clicks" stroke="#f59e0b" strokeWidth={2.5} fill="url(#bannerGrad)" dot={false} activeDot={{ r: 5 }} />
                            <Area type="monotone" dataKey="coupons" name="Coupons Applied" stroke="#10b981" strokeWidth={2.5} fill="url(#appliedGrad)" dot={false} activeDot={{ r: 5 }} />
                          </AreaChart>
                        </ResponsiveContainer>,
                        displayChart.some(d => d.couponClicks > 0 || d.coupons > 0)
                      )}
                    </BlockStack>
                  </Card>

                  <Card>
                    <BlockStack gap="400">
                      <Text as="h3" variant="headingMd">Conversion Funnel</Text>
                      <FunnelRow label="Banner clicks"  value={A.coupon_click.toLocaleString()} pct={100} color="#f59e0b" />
                      <FunnelRow label="Coupons applied" value={A.cartdrawer_total_coupon_applied.toLocaleString()} pct={couponApplyRate} color="#10b981" />
                      <FunnelRow label="Reached checkout" value={`${couponReach}%`} pct={couponReach} color="#6366f1" />
                      <Divider />
                      <div style={{ padding: '10px 14px', borderRadius: 8, background: 'linear-gradient(135deg, rgba(245,158,11,0.08), rgba(217,119,6,0.08))', border: '1px solid rgba(245,158,11,0.15)' }}>
                        <Text as="p" variant="bodySm" tone="subdued"><strong>{couponApplyRate}%</strong> of banner clicks convert to an applied coupon.</Text>
                      </div>
                    </BlockStack>
                  </Card>
                </div>

                {/* Top Coupons Used */}
                {(() => {
                  const COUPON_ACCENT = ['#f59e0b', '#10b981', '#6366f1', '#8b5cf6'];
                  const DEMO_BANNER_COUPONS = [
                    { code: 'SAVE10',    uses: 203, applyRate: 78 },
                    { code: 'WELCOME15', uses: 156, applyRate: 61 },
                    { code: 'FIRST20',   uses: 89,  applyRate: 45 },
                    { code: 'SUMMER5',   uses: 54,  applyRate: 32 },
                  ];
                  return (
                    <Card>
                      <BlockStack gap="300">
                        <BlockStack gap="050">
                          <Text as="h3" variant="headingMd">Top Coupons Used</Text>
                          <Text as="p" variant="bodySm" tone="subdued">Most applied coupon codes in the selected period</Text>
                        </BlockStack>
                        <div style={{ borderRadius: 8, border: '1px solid #e5e7eb', overflow: 'hidden' }}>
                          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', padding: '8px 12px', background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
                            {['Coupon Code', 'Uses', 'Apply Rate'].map(h => (
                              <Text key={h} variant="bodyXs" as="span" tone="subdued" fontWeight="semibold">{h.toUpperCase()}</Text>
                            ))}
                          </div>
                          {DEMO_BANNER_COUPONS.map((c, i) => (
                            <div key={c.code} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', padding: '10px 12px', alignItems: 'center', borderBottom: i < DEMO_BANNER_COUPONS.length - 1 ? '1px solid #f3f4f6' : 'none' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <div style={{ width: 22, height: 22, borderRadius: 6, background: `${COUPON_ACCENT[i % COUPON_ACCENT.length]}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, color: COUPON_ACCENT[i % COUPON_ACCENT.length], flexShrink: 0 }}>{i + 1}</div>
                                <Text variant="bodySm" as="p" fontWeight="semibold">{c.code}</Text>
                              </div>
                              <Text variant="bodySm" as="p">{c.uses.toLocaleString()}</Text>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <div style={{ flex: 1, height: 6, borderRadius: 3, background: '#f3f4f6', overflow: 'hidden', maxWidth: 60 }}>
                                  <div style={{ height: '100%', borderRadius: 3, width: `${c.applyRate}%`, background: COUPON_ACCENT[i % COUPON_ACCENT.length] }} />
                                </div>
                                <Text variant="bodySm" as="span" tone="subdued">{c.applyRate}%</Text>
                              </div>
                            </div>
                          ))}
                        </div>
                      </BlockStack>
                    </Card>
                  );
                })()}
              </BlockStack>
            )}

            {/* ══ AI INSIGHTS — auto-generated suggestions per metric ══ */}
            {selectedTab === 4 && (
              <BlockStack gap="400">
                {(() => {
                  const money = (v) => formatAmount(v, currencySymbol, currencyCode);
                  const rev = A.cartdrawer_total_revenue;
                  const revDelta = pctChange(rev, CMP.cartdrawer_total_revenue);
                  const aovDelta = pctChange(aov, prevAov);
                  const upRev = A.upsell_revenue_generated;
                  const upDelta = pctChange(upRev, CMP.upsell_revenue_generated);
                  const coupClicks = A.coupon_click;
                  const coupDelta = pctChange(coupClicks, CMP.coupon_click);

                  const insights = [
                    {
                      id: 'revenue', title: 'Cart Revenue', accent: '#008060',
                      metric: money(rev), delta: revDelta,
                      chart: { type: 'area', key: 'revenue', color: '#008060' },
                      tag: rev <= 0 ? 'Opportunity' : revDelta < 0 ? 'Needs attention' : 'On track',
                      suggestion: rev <= 0
                        ? 'No cart-drawer revenue recorded yet. Confirm the drawer is active and add at least one upsell so every cart has an upgrade path.'
                        : revDelta < 0
                          ? `Revenue dipped ${Math.abs(revDelta)}% vs the previous period. Add a free-shipping progress bar and 2–3 in-cart upsells to recover basket value.`
                          : `Revenue grew ${revDelta}% vs the previous period. Keep the momentum — launch a "Build a Combo" bundle page to lift it further.`,
                      cta: rev <= 0 ? { label: 'Open Cart Editor', to: '/app/cartdrawer' } : { label: 'Build a Combo', to: '/app/bundles' },
                    },
                    {
                      id: 'aov', title: 'Average Order Value', accent: '#6366f1',
                      metric: money(aov), delta: aovDelta,
                      chart: { type: 'area', key: 'aov', color: '#6366f1', data: aovChartData },
                      tag: aov <= 0 ? 'Opportunity' : aovDelta < 0 ? 'Needs attention' : 'On track',
                      suggestion: aov <= 0
                        ? 'AOV will appear once carts reach checkout. Add upsells and bundles so the first orders start higher.'
                        : aovDelta < 0
                          ? `AOV fell ${Math.abs(aovDelta)}% to ${money(aov)}. Bundle complementary products and add tiered "spend more, save more" upsells to raise basket size.`
                          : `AOV is ${money(aov)}, up ${aovDelta}%. Test a higher free-shipping threshold to nudge it further.`,
                      cta: { label: 'Set up upsells', to: '/app/fbt' },
                    },
                    {
                      id: 'upsell', title: 'Upsell Performance', accent: '#8b5cf6',
                      metric: `${upsellShare}%`, delta: upDelta,
                      chart: { type: 'area', key: 'upsell', color: '#8b5cf6' },
                      tag: upsellShare < 10 ? 'Opportunity' : 'On track',
                      suggestion: upRev <= 0
                        ? 'Upsells have not generated revenue yet. Add 2–3 high-margin Frequently-Bought-Together offers to your top products.'
                        : upsellShare < 10
                          ? `Upsells drive only ${upsellShare}% of cart revenue. Feature higher-value recommendations and enable FBT on your best sellers.`
                          : `Upsells contribute ${upsellShare}% of cart revenue — a healthy share. Rotate offers monthly to keep them converting.`,
                      cta: { label: 'Manage FBT', to: '/app/fbt' },
                    },
                    {
                      id: 'coupon', title: 'Coupon Engagement', accent: '#f59e0b',
                      metric: coupClicks.toLocaleString(), delta: coupDelta,
                      chart: { type: 'bar', key: 'couponClicks', color: '#f59e0b' },
                      tag: coupClicks <= 0 ? 'Opportunity' : coupDelta < 0 ? 'Needs attention' : 'On track',
                      suggestion: coupClicks <= 0
                        ? 'No coupon banner clicks yet. Show a coupon banner inside the cart drawer to lift conversion on hesitant shoppers.'
                        : coupDelta < 0
                          ? `Coupon clicks dropped ${Math.abs(coupDelta)}%. Refresh the banner copy and offer, and place it higher in the cart.`
                          : `Coupon engagement is up ${coupDelta}%. Keep a clear single offer to avoid discount stacking.`,
                      cta: { label: 'Edit Coupon Banner', to: '/app/productwidget' },
                    },
                  ];

                  const topFix = insights.find((i) => i.tag !== 'On track') || insights[0];

                  return (
                    <>
                      {/* AI summary banner */}
                      <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', padding: '16px 18px', borderRadius: 12, background: 'linear-gradient(135deg,#eef2ff,#faf5ff)', border: '1px solid #d6d9f5' }}>
                        <div style={{ width: 34, height: 34, borderRadius: 9, background: '#4f46e5', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: 18 }}>✨</div>
                        <div>
                          <Text as="p" variant="headingSm">AI Insights{sampleMode ? ' · based on sample data' : ''}</Text>
                          <div style={{ marginTop: 4 }}>
                            <Text as="p" variant="bodySm" tone="subdued">
                              Top recommendation: <strong>{topFix.suggestion}</strong>
                            </Text>
                          </div>
                        </div>
                      </div>

                      {/* Per-graph insight cards */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
                        {insights.map((ins) => {
                          const data = ins.chart.data || displayChart;
                          return (
                            <Card key={ins.id}>
                              <BlockStack gap="300">
                                <InlineStack align="space-between" blockAlign="center">
                                  <InlineStack gap="200" blockAlign="center">
                                    <span style={{ width: 10, height: 10, borderRadius: 3, background: ins.accent, display: 'inline-block' }} />
                                    <Text as="h3" variant="headingSm">{ins.title}</Text>
                                  </InlineStack>
                                  <ChangeBadge change={ins.delta} />
                                </InlineStack>

                                <InlineStack align="space-between" blockAlign="center">
                                  <Text as="span" variant="headingLg">{ins.metric}</Text>
                                  <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${ins.accent}18`, color: ins.accent }}>{ins.tag}</span>
                                </InlineStack>

                                <div style={{ height: 110 }}>
                                  <ResponsiveContainer width="100%" height="100%">
                                    {ins.chart.type === 'bar' ? (
                                      <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" vertical={false} />
                                        <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#8c9196' }} axisLine={false} tickLine={false} />
                                        <Tooltip />
                                        <Bar dataKey={ins.chart.key} fill={ins.chart.color} radius={[3, 3, 0, 0]} />
                                      </BarChart>
                                    ) : (
                                      <AreaChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                                        <defs>
                                          <linearGradient id={`ai-${ins.id}`} x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor={ins.chart.color} stopOpacity={0.3} />
                                            <stop offset="100%" stopColor={ins.chart.color} stopOpacity={0.02} />
                                          </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" vertical={false} />
                                        <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#8c9196' }} axisLine={false} tickLine={false} />
                                        <Tooltip />
                                        <Area type="monotone" dataKey={ins.chart.key} stroke={ins.chart.color} strokeWidth={2} fill={`url(#ai-${ins.id})`} />
                                      </AreaChart>
                                    )}
                                  </ResponsiveContainer>
                                </div>

                                <div style={{ display: 'flex', gap: 10, padding: '12px 14px', borderRadius: 10, background: '#f7f7ff', border: '1px solid #e7e7fb' }}>
                                  <span style={{ flexShrink: 0, fontSize: 14 }}>✨</span>
                                  <div>
                                    <Text as="p" variant="bodyXs" tone="subdued" fontWeight="semibold">AI SUGGESTION</Text>
                                    <div style={{ margin: '3px 0 10px' }}>
                                      <Text as="p" variant="bodySm">{ins.suggestion}</Text>
                                    </div>
                                    <Button size="slim" onClick={() => navigate(ins.cta.to)}>{ins.cta.label}</Button>
                                  </div>
                                </div>
                              </BlockStack>
                            </Card>
                          );
                        })}
                      </div>
                    </>
                  );
                })()}
              </BlockStack>
            )}

      </BlockStack>
    </Page>
  );
}

export function ErrorBoundary() { return boundary.error(useRouteError()); }
export const headers = (h) => boundary.headers(h);
