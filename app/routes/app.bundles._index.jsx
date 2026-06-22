import { useLoaderData, useNavigate } from 'react-router';
import {
  Page,
  Card,
  BlockStack,
  InlineStack,
  InlineGrid,
  Text,
  Icon,
} from '@shopify/polaris';
import {
  PageIcon,
  StoreIcon,
  ChartVerticalIcon,
  CashDollarIcon,
  WandIcon,
  CheckCircleIcon,
} from '@shopify/polaris-icons';
import { authenticate } from '../shopify.server';
import { getDb, sendToPhp } from '../utils/api-helpers';
import { BundleStackMock } from '../components/feature/BundleStackMock';
import BrixBar from '../components/ai-agent/BrixBar';
import TemplateManager from '../components/bundles/TemplateManager';

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  let templateCount = 0;
  let publishedCount = 0;
  let publishedPages = [];
  let templates = [];

  try {
    const { default: prisma } = await import('../db.server');

    // Ensure the templates table exists (moved here from the old templates route)
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS combo_templates (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        shop_domain TEXT NOT NULL,
        name TEXT NOT NULL DEFAULT '',
        slug TEXT,
        template_type TEXT NOT NULL DEFAULT 'grid',
        status TEXT NOT NULL DEFAULT 'draft',
        is_active INTEGER NOT NULL DEFAULT 1,
        version INTEGER NOT NULL DEFAULT 1,
        description TEXT,
        features TEXT,
        customization_data TEXT,
        page_handle TEXT,
        page_id TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `).catch(() => {});
    await prisma.$executeRawUnsafe(`ALTER TABLE combo_templates ADD COLUMN page_handle TEXT`).catch(() => {});
    await prisma.$executeRawUnsafe(`ALTER TABLE combo_templates ADD COLUMN page_id TEXT`).catch(() => {});

    const countRows = await prisma.$queryRawUnsafe(
      `SELECT COUNT(*) as count FROM combo_templates WHERE shop_domain = ? AND is_active = 1`,
      shop
    ).catch(() => [{ count: 0 }]);
    templateCount = Number(countRows[0]?.count ?? 0);

    const pubRows = await prisma.$queryRawUnsafe(
      `SELECT name, page_handle, page_url, updated_at FROM combo_templates
       WHERE shop_domain = ? AND page_url IS NOT NULL AND page_url != ''
       ORDER BY updated_at DESC LIMIT 10`,
      shop
    ).catch(() => []);
    publishedPages = Array.isArray(pubRows) ? pubRows : [];
    publishedCount = publishedPages.length;

    const rows = await prisma.$queryRawUnsafe(
      `SELECT * FROM combo_templates WHERE shop_domain = ? ORDER BY updated_at DESC`,
      shop
    ).catch(() => []);
    templates = (Array.isArray(rows) ? rows : []).map((r) => ({
      id: Number(r.id),
      title: r.name || 'Untitled',
      active: r.is_active === 1,
      config: (() => { try { return JSON.parse(r.customization_data || '{}'); } catch { return {}; } })(),
      template_type: r.template_type || 'grid',
      slug: r.slug,
      status: r.status,
      page_url: r.page_handle,
      created_at: r.created_at,
      updated_at: r.updated_at,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  } catch { /* table may not exist yet */ }

  return { templateCount, publishedCount, publishedPages, templates, shop };
};

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  if (request.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  const contentType = request.headers.get('content-type') || '';
  let data;
  try {
    if (contentType.includes('application/json')) {
      data = await request.json();
    } else {
      const form = await request.formData();
      data = Object.fromEntries(form.entries());
    }
  } catch {
    return Response.json({ error: 'Failed to parse request data' }, { status: 400 });
  }

  const { intent, id } = data;

  // DELETE — call PHP directly, no pre-fetch needed
  if (intent === 'delete') {
    try {
      const dbResult = await sendToPhp(
        { event: 'delete', resource: 'templates', shop, data: { id } },
        'templates.php'
      );
      if (!dbResult?.success) {
        return Response.json(
          { success: false, error: dbResult?.error || 'PHP rejected the delete' },
          { status: 500 }
        );
      }
      return Response.json({ success: true, message: 'Template deleted' });
    } catch (dbError) {
      return Response.json({ success: false, error: dbError.message }, { status: 500 });
    }
  }

  // TOGGLE — only fetch DB for toggle since we need the full template object
  if (intent === 'toggle_active') {
    const active = data.active === 'true' || data.active === true;
    try {
      const dbResult = await sendToPhp(
        { event: 'update', resource: 'templates', shop, data: { id, active } },
        'templates.php'
      );
      if (!dbResult?.success) {
        return Response.json(
          { success: false, error: dbResult?.error || 'PHP rejected the update' },
          { status: 500 }
        );
      }
      return Response.json({
        success: true,
        message: `Template marked as ${active ? 'active' : 'inactive'}`,
      });
    } catch (dbError) {
      return Response.json({ success: false, error: dbError.message }, { status: 500 });
    }
  }

  // DEFAULT — Template Creation (needs DB to generate next ID)
  try {
    const db = await getDb(shop);
    const templates = db.templates || [];

    let { title, config, layout } = data;
    if (!title) title = 'Untitled Template';
    if (!config) config = { layout: layout || 'layout1' };
    if (typeof config === 'string') {
      try {
        config = JSON.parse(config);
      } catch {
        config = { layout: layout || 'layout1' };
      }
    }
    if (!config.layout && layout) config.layout = layout;

    if (!config.layout) {
      return Response.json({ error: 'Invalid configuration: Missing Layout' }, { status: 400 });
    }

    const newTemplate = {
      id: Math.max(...templates.map((t) => t.id), 0) + 1,
      title,
      config,
      active: true,
      shop,
      createdAt: new Date().toISOString(),
    };

    try {
      await sendToPhp(
        { event: 'create', resource: 'templates', shop, data: newTemplate },
        'templates.php'
      );
    } catch (dbError) {
      console.error('[Templates Sync] MySQL Create Error:', dbError.message);
    }
    return Response.json({
      success: true,
      message: 'Template created successfully',
      newTemplateId: newTemplate.id,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
};

export default function AppBundlesIndex() {
  const { templateCount, publishedCount } = useLoaderData();
  const navigate = useNavigate();

  const stats = [
    { label: 'Active Templates', value: String(templateCount), icon: PageIcon,          accent: '#6366f1', soft: '#eef0ff' },
    { label: 'Published Pages',  value: String(publishedCount), icon: StoreIcon,         accent: '#059669', soft: '#e7f8f0' },
    { label: 'Conversions',      value: '0',                    icon: ChartVerticalIcon, accent: '#2563eb', soft: '#e8f0ff' },
    { label: 'Bundle Revenue',   value: '$0.00',                icon: CashDollarIcon,    accent: '#d97706', soft: '#fdf2e3' },
  ];

  const steps = [
    { label: 'Pick a template',     sub: 'Choose a guided, tabbed, or grid layout', href: '/app/bundles', done: templateCount > 0 },
    { label: 'Customize your combo', sub: 'Set collections, content, and styling',  href: '/app/bundles/customize', done: false },
    { label: 'Publish a page',       sub: 'Save & publish to go live on your store', href: '/app/bundles/customize', done: publishedCount > 0 },
  ];
  const doneCount = steps.filter(s => s.done).length;

  return (
    <Page fullWidth title="Dashboard">
      <style>{`
.bac-hero{position:relative;overflow:hidden;border-radius:16px;padding:28px 32px;background:linear-gradient(120deg,#4f46e5 0%,#7c3aed 55%,#9333ea 100%);color:#fff;box-shadow:0 12px 30px rgba(79,70,229,.28)}
.bac-hero::after{content:'';position:absolute;right:-60px;top:-60px;width:240px;height:240px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.18) 0%,rgba(255,255,255,0) 70%)}
.bac-hero::before{content:'';position:absolute;right:120px;bottom:-80px;width:200px;height:200px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.12) 0%,rgba(255,255,255,0) 70%)}
.bac-hero-inner{position:relative;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:24px;flex-wrap:wrap}
.bac-hero-pill{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;background:rgba(255,255,255,.18);padding:5px 12px;border-radius:999px;backdrop-filter:blur(4px)}
.bac-hero-title{font-size:26px;font-weight:800;line-height:1.15;margin:14px 0 6px;letter-spacing:-.4px}
.bac-hero-sub{font-size:14px;line-height:1.5;color:rgba(255,255,255,.9);max-width:520px}
.bac-hero-actions{display:flex;gap:10px;margin-top:18px;flex-wrap:wrap}
.bac-hero-btn{display:inline-flex;align-items:center;gap:7px;font-size:13px;font-weight:700;padding:10px 18px;border-radius:10px;cursor:pointer;border:none;transition:transform .12s ease,box-shadow .12s ease}
.bac-hero-btn:hover{transform:translateY(-1px)}
.bac-hero-btn--primary{background:#fff;color:#5b21b6;box-shadow:0 6px 16px rgba(0,0,0,.18)}
.bac-hero-btn--ghost{background:rgba(255,255,255,.14);color:#fff;border:1px solid rgba(255,255,255,.35)}
.bac-hero-emoji{font-size:64px;line-height:1;filter:drop-shadow(0 8px 14px rgba(0,0,0,.25))}

.bac-stat{display:flex;align-items:center;gap:14px}
.bac-stat-icon{width:44px;height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.bac-stat-icon svg{width:22px;height:22px}

.bac-row{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-radius:10px;background:#fafbfb;border:1px solid #e1e3e5;cursor:pointer;transition:background .12s ease,border-color .12s ease}
.bac-row:hover{background:#f1f3f9;border-color:#d6d9ef}
.bac-row-icon{width:34px;height:34px;border-radius:9px;display:flex;align-items:center;justify-content:center;flex-shrink:0;background:#eef0ff}
.bac-row-icon svg{width:18px;height:18px}

.bac-step{display:flex;align-items:flex-start;gap:12px;padding:12px 14px;border-radius:10px;border:1px solid #e1e3e5;cursor:pointer;transition:background .12s ease}
.bac-step:hover{background:#fafbfb}
.bac-step-dot{width:22px;height:22px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center;margin-top:1px}
.bac-step-dot svg{width:22px;height:22px}
.bac-step-num{width:22px;height:22px;border-radius:50%;border:2px solid #c9cdd6;color:#8c9196;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:1px}
.bac-progress-track{height:8px;border-radius:999px;background:#eceef2;overflow:hidden}
.bac-progress-fill{height:100%;border-radius:999px;background:linear-gradient(90deg,#6366f1,#9333ea);transition:width .3s ease}
      `}</style>

      <BlockStack gap="500">

        {/* Hero */}
        <div className="bac-hero">
          <div className="bac-hero-inner">
            <div>
              <span className="bac-hero-pill">Bundle Builder</span>
              <div className="bac-hero-title">Build bundle pages that lift order value</div>
              <div className="bac-hero-sub">
                Create guided, tabbed, or grid bundle pages — no theme code required.
              </div>
              <div className="bac-hero-actions">
                <button
                  className="bac-hero-btn bac-hero-btn--primary"
                  onClick={() => navigate('/app/bundles/customize')}
                >
                  Create a bundle
                </button>
                <button
                  className="bac-hero-btn bac-hero-btn--ghost"
                  onClick={() => navigate('/app/bundles')}
                >
                  Browse templates
                </button>
              </div>
            </div>
            <div className="bac-hero-visual" aria-hidden="true"><BundleStackMock /></div>
          </div>
        </div>

        <BrixBar size="md" floating />

        {/* Stats row */}
        <InlineGrid columns={{ xs: 1, sm: 2, md: 4 }} gap="400">
          {stats.map(s => (
            <Card key={s.label}>
              <div className="bac-stat">
                <div className="bac-stat-icon" style={{ background: s.soft, color: s.accent }}>
                  <Icon source={s.icon} />
                </div>
                <BlockStack gap="050">
                  <Text as="p" variant="bodySm" tone="subdued">{s.label}</Text>
                  <Text as="p" variant="headingLg">{s.value}</Text>
                </BlockStack>
              </div>
            </Card>
          ))}
        </InlineGrid>

        {/* Template page (moved template manager) */}
        <TemplateManager />

        {/* Getting started + quick actions */}
        <InlineGrid columns={{ xs: 1, md: '1fr 1fr' }} gap="400">

            {/* Getting started */}
            <Card>
              <BlockStack gap="300">
                <InlineStack align="space-between" blockAlign="center">
                  <Text as="h2" variant="headingMd">Getting Started</Text>
                  <Text as="span" variant="bodySm" tone="subdued">{doneCount} of {steps.length}</Text>
                </InlineStack>
                <div className="bac-progress-track">
                  <div className="bac-progress-fill" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
                </div>
                <BlockStack gap="150">
                  {steps.map((step, i) => (
                    <div key={step.label} className="bac-step" onClick={() => navigate(step.href)}>
                      {step.done ? (
                        <div className="bac-step-dot" style={{ color: '#059669' }}>
                          <Icon source={CheckCircleIcon} />
                        </div>
                      ) : (
                        <div className="bac-step-num">{i + 1}</div>
                      )}
                      <BlockStack gap="050">
                        <Text as="p" variant="bodySm" fontWeight="semibold">{step.label}</Text>
                        <Text as="p" variant="bodyXs" tone="subdued">{step.sub}</Text>
                      </BlockStack>
                    </div>
                  ))}
                </BlockStack>
              </BlockStack>
            </Card>

            {/* Quick Actions */}
            <Card>
              <BlockStack gap="300">
                <Text as="h2" variant="headingMd">Quick Actions</Text>
                <BlockStack gap="150">
                  {[
                    { label: 'Template Library',  sub: 'Browse preset layouts',      href: '/app/bundles', icon: PageIcon,          tint: '#eef0ff', accent: '#6366f1' },
                    { label: 'Customize Builder', sub: 'Design your bundle page',     href: '/app/bundles/customize', icon: WandIcon,          tint: '#f3e8ff', accent: '#9333ea' },
                    { label: 'Analytics',         sub: 'View impressions & revenue',  href: '/app/analytics?tab=combo-builder', icon: ChartVerticalIcon, tint: '#e8f0ff', accent: '#2563eb' },
                  ].map(item => (
                    <div key={item.label} className="bac-row" onClick={() => navigate(item.href)}>
                      <InlineStack gap="300" blockAlign="center">
                        <div className="bac-row-icon" style={{ background: item.tint, color: item.accent }}>
                          <Icon source={item.icon} />
                        </div>
                        <div>
                          <Text as="p" variant="bodySm" fontWeight="semibold">{item.label}</Text>
                          <Text as="p" variant="bodyXs" tone="subdued">{item.sub}</Text>
                        </div>
                      </InlineStack>
                      <Text as="span" variant="bodySm" tone="subdued">›</Text>
                    </div>
                  ))}
                </BlockStack>
              </BlockStack>
            </Card>

        </InlineGrid>

      </BlockStack>
    </Page>
  );
}
