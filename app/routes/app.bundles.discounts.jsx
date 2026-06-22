import { useState, useCallback, useMemo } from 'react';
import { useLoaderData, useSubmit, useNavigation, useRouteError } from 'react-router';
import {
  Page, Card, BlockStack, InlineStack, Text, TextField, Select,
  Button, Badge, Icon, EmptyState, Divider,
} from '@shopify/polaris';
import {
  DiscountIcon, CashDollarIcon, RewardIcon, DiscountFilledIcon,
  PlusIcon, EditIcon, DeleteIcon,
} from '@shopify/polaris-icons';
import { boundary } from '@shopify/shopify-app-react-router/server';
import { authenticate } from '../shopify.server';
import prisma from '../db.server';
import { useCurrency } from '../components/CurrencyContext';
import { formatAmount } from '../utils/currency.shared';
import {
  listDiscounts, createDiscount, updateDiscount, deleteDiscount,
} from '../services/combo-discounts.server';

/* ─── loader / action ─────────────────────────────────────────── */
export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const discounts = await listDiscounts(shop);
  let templates = [];
  try {
    templates = await prisma.comboTemplate.findMany({
      where: { shop },
      select: { id: true, name: true },
      orderBy: { createdAt: 'desc' },
    });
  } catch { /* table may be empty */ }
  return { discounts, templates };
};

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const fd = await request.formData();
  const intent = fd.get('intent');

  if (intent === 'delete') {
    await deleteDiscount(shop, fd.get('id'));
    return { ok: true };
  }
  if (intent === 'toggle') {
    await updateDiscount(shop, fd.get('id'), { status: fd.get('status') });
    return { ok: true };
  }

  const data = {
    name: (fd.get('name') || '').toString().trim() || 'Untitled discount',
    type: fd.get('type') || 'percentage',
    value: parseFloat(fd.get('value') || '0') || 0,
    appliesTo: fd.get('appliesTo') || 'all',
    appliesToName: fd.get('appliesToName') || 'All combos',
    minItems: parseInt(fd.get('minItems') || '2', 10) || 2,
    status: fd.get('status') || 'active',
  };
  if (intent === 'update') await updateDiscount(shop, fd.get('id'), data);
  else await createDiscount(shop, data);
  return { ok: true };
};

/* ─── helpers ─────────────────────────────────────────────────── */
const TYPE_OPTIONS = [
  { label: 'Percentage off', value: 'percentage' },
  { label: 'Fixed amount off', value: 'fixed' },
  { label: 'Tiered (buy more, save more)', value: 'tiered' },
  { label: 'Buy one get one (BOGO)', value: 'bogo' },
];
const STATUS_OPTIONS = [
  { label: 'Active', value: 'active' },
  { label: 'Paused', value: 'paused' },
  { label: 'Scheduled', value: 'scheduled' },
];
const TYPE_LABEL = { percentage: 'Percentage', fixed: 'Fixed amount', tiered: 'Tiered', bogo: 'BOGO' };
const NEEDS_VALUE = (t) => t === 'percentage' || t === 'fixed' || t === 'tiered';

function statusTone(s) {
  if (s === 'active') return 'success';
  if (s === 'scheduled') return 'info';
  return undefined;
}

function StatCard({ label, value, sub, icon, accent }) {
  return (
    <div style={{
      background: '#fff', borderRadius: 12, padding: 18,
      border: '1px solid #e1e3e5', boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
    }}>
      <InlineStack gap="200" blockAlign="center">
        <span style={{
          width: 32, height: 32, borderRadius: 9, display: 'inline-flex',
          alignItems: 'center', justifyContent: 'center',
          background: `${accent}18`, color: accent, flexShrink: 0,
        }}>
          <span style={{ width: 18, height: 18 }}><Icon source={icon} /></span>
        </span>
        <Text as="p" variant="bodySm" tone="subdued">{label}</Text>
      </InlineStack>
      <div style={{ margin: '12px 0 2px' }}>
        <Text as="p" variant="heading2xl" fontWeight="bold">{value}</Text>
      </div>
      {sub && <Text as="p" variant="bodyXs" tone="subdued">{sub}</Text>}
    </div>
  );
}

const EMPTY_FORM = { id: null, name: '', type: 'percentage', value: '', appliesTo: 'all', minItems: '2', status: 'active' };

/* ─── component ───────────────────────────────────────────────── */
export default function BundleDiscounts() {
  const { discounts, templates } = useLoaderData();
  const { symbol: currencySymbol, code: currencyCode } = useCurrency();
  const submit = useSubmit();
  const nav = useNavigation();
  const saving = nav.state !== 'idle';

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const setField = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const appliesToOptions = useMemo(() => ([
    { label: 'All combos', value: 'all' },
    ...templates.map((t) => ({ label: t.name, value: t.id })),
  ]), [templates]);

  /* derived stats */
  const stats = useMemo(() => {
    const active = discounts.filter((d) => d.status === 'active').length;
    const redemptions = discounts.reduce((s, d) => s + (d.redemptions || 0), 0);
    const revenue = discounts.reduce((s, d) => s + (d.revenue || 0), 0);
    const pctVals = discounts.filter((d) => d.type === 'percentage').map((d) => d.value);
    const avgPct = pctVals.length ? Math.round(pctVals.reduce((a, b) => a + b, 0) / pctVals.length) : 0;
    return { active, redemptions, revenue, avgPct };
  }, [discounts]);

  const formatValue = (d) => {
    if (d.type === 'percentage') return `${d.value}% off`;
    if (d.type === 'fixed') return `${formatAmount(d.value, currencySymbol, currencyCode)} off`;
    if (d.type === 'tiered') return `Up to ${d.value}% off`;
    return 'Buy one get one';
  };

  const openCreate = () => { setForm(EMPTY_FORM); setShowForm(true); };
  const openEdit = (d) => {
    setForm({ id: d.id, name: d.name, type: d.type, value: String(d.value ?? ''), appliesTo: d.appliesTo, minItems: String(d.minItems ?? 2), status: d.status });
    setShowForm(true);
  };

  const handleSave = () => {
    const fd = new FormData();
    fd.append('intent', form.id ? 'update' : 'create');
    if (form.id) fd.append('id', form.id);
    fd.append('name', form.name);
    fd.append('type', form.type);
    fd.append('value', NEEDS_VALUE(form.type) ? form.value : '0');
    fd.append('appliesTo', form.appliesTo);
    fd.append('appliesToName', appliesToOptions.find((o) => o.value === form.appliesTo)?.label || 'All combos');
    fd.append('minItems', form.minItems);
    fd.append('status', form.status);
    submit(fd, { method: 'post' });
    setShowForm(false);
  };

  const handleDelete = (id) => {
    const fd = new FormData();
    fd.append('intent', 'delete');
    fd.append('id', id);
    submit(fd, { method: 'post' });
  };

  const handleToggle = (d) => {
    const fd = new FormData();
    fd.append('intent', 'toggle');
    fd.append('id', d.id);
    fd.append('status', d.status === 'active' ? 'paused' : 'active');
    submit(fd, { method: 'post' });
  };

  return (
    <Page
      fullWidth
      title="Combo Discounts"
      subtitle="Build, customize and track discounts for your bundle pages"
      primaryAction={{ content: 'Create discount', icon: PlusIcon, onAction: openCreate }}
    >
      <BlockStack gap="500">

        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
          <StatCard label="Active Discounts"   value={String(stats.active)} sub={`${discounts.length} total`} icon={DiscountIcon} accent="#6366f1" />
          <StatCard label="Total Redemptions"  value={stats.redemptions.toLocaleString()} sub="Times applied" icon={RewardIcon} accent="#10b981" />
          <StatCard label="Revenue Influenced" value={formatAmount(stats.revenue, currencySymbol, currencyCode)} sub="From discounted combos" icon={CashDollarIcon} accent="#8b5cf6" />
          <StatCard label="Avg. Discount"      value={`${stats.avgPct}%`} sub="Across % discounts" icon={DiscountFilledIcon} accent="#f59e0b" />
        </div>

        {/* Create / edit form */}
        {showForm && (
          <Card>
            <BlockStack gap="400">
              <InlineStack align="space-between" blockAlign="center">
                <Text as="h3" variant="headingMd">{form.id ? 'Edit discount' : 'New discount'}</Text>
                <Button variant="plain" onClick={() => setShowForm(false)}>Cancel</Button>
              </InlineStack>
              <Divider />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <TextField label="Discount name" value={form.name} onChange={setField('name')} placeholder="e.g. Summer Bundle Deal" autoComplete="off" />
                <Select label="Discount type" options={TYPE_OPTIONS} value={form.type} onChange={setField('type')} />
                {NEEDS_VALUE(form.type) && (
                  <TextField
                    label={form.type === 'fixed' ? 'Amount off' : 'Percentage off'}
                    type="number"
                    value={form.value}
                    onChange={setField('value')}
                    prefix={form.type === 'fixed' ? currencySymbol : undefined}
                    suffix={form.type !== 'fixed' ? '%' : undefined}
                    autoComplete="off"
                  />
                )}
                <Select label="Applies to" options={appliesToOptions} value={form.appliesTo} onChange={setField('appliesTo')} />
                <TextField label="Minimum items in combo" type="number" value={form.minItems} onChange={setField('minItems')} autoComplete="off" />
                <Select label="Status" options={STATUS_OPTIONS} value={form.status} onChange={setField('status')} />
              </div>
              <InlineStack align="end" gap="200">
                <Button onClick={() => setShowForm(false)}>Cancel</Button>
                <Button variant="primary" loading={saving} onClick={handleSave}>{form.id ? 'Save changes' : 'Create discount'}</Button>
              </InlineStack>
            </BlockStack>
          </Card>
        )}

        {/* Discounts list */}
        <Card padding="0">
          {discounts.length === 0 ? (
            <EmptyState
              heading="No combo discounts yet"
              image=""
              action={{ content: 'Create discount', onAction: openCreate }}
            >
              <p>Create your first discount to reward customers for building bigger combos.</p>
            </EmptyState>
          ) : (
            <div>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.2fr 1.4fr 1fr 0.8fr 0.8fr auto', padding: '12px 16px', background: '#f9fafb', borderBottom: '1px solid #e5e7eb', gap: 12 }}>
                {['Name', 'Type', 'Discount', 'Applies to', 'Uses', 'Status', ''].map((h) => (
                  <Text key={h} as="span" variant="bodyXs" tone="subdued" fontWeight="semibold">{h.toUpperCase()}</Text>
                ))}
              </div>
              {discounts.map((d, i) => (
                <div key={d.id} style={{ display: 'grid', gridTemplateColumns: '2fr 1.2fr 1.4fr 1fr 0.8fr 0.8fr auto', padding: '12px 16px', alignItems: 'center', gap: 12, borderBottom: i < discounts.length - 1 ? '1px solid #f3f4f6' : 'none' }}>
                  <Text as="span" variant="bodyMd" fontWeight="semibold">{d.name}</Text>
                  <Text as="span" variant="bodySm" tone="subdued">{TYPE_LABEL[d.type] || d.type}</Text>
                  <Text as="span" variant="bodySm">{formatValue(d)}</Text>
                  <Text as="span" variant="bodySm" tone="subdued">{d.appliesToName || 'All combos'}</Text>
                  <Text as="span" variant="bodySm">{(d.redemptions || 0).toLocaleString()}</Text>
                  <div><Badge tone={statusTone(d.status)}>{d.status.charAt(0).toUpperCase() + d.status.slice(1)}</Badge></div>
                  <InlineStack gap="100" wrap={false}>
                    <Button size="micro" onClick={() => handleToggle(d)}>{d.status === 'active' ? 'Pause' : 'Activate'}</Button>
                    <Button size="micro" icon={EditIcon} accessibilityLabel="Edit" onClick={() => openEdit(d)} />
                    <Button size="micro" icon={DeleteIcon} tone="critical" accessibilityLabel="Delete" onClick={() => handleDelete(d.id)} />
                  </InlineStack>
                </div>
              ))}
            </div>
          )}
        </Card>

      </BlockStack>
    </Page>
  );
}

export function ErrorBoundary() { return boundary.error(useRouteError()); }
export const headers = (h) => boundary.headers(h);
