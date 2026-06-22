# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Verification Rule — Playwright Required

**After every UI change, Claude MUST:**
1. Ask permision via user input to verify output if user says yes then proceed other wise just report done.
2. Take a Playwright screenshot of the affected page(s) at `http://localhost:3000`
3. Visually inspect the screenshot for layout issues (misalignment, overflow, broken spacing, overlapping elements)
4. Fix any issues found and re-screenshot until the page looks correct
5. Only report the task as done after a clean screenshot confirms it

Do not skip this step. Do not report success without a passing screenshot.

## Commands

```bash
# Local development (starts Shopify CLI tunnel + Vite dev server)
npm run dev            # alias: shopify app dev

# Build for production
npm run build          # react-router build

# Serve production build
npm run start          # react-router-serve ./build/server/index.js

# Database
npm run setup          # prisma generate && prisma migrate deploy (run after DB changes)
npx prisma studio      # GUI browser for the SQLite/MySQL DB
npx prisma migrate dev # Create and apply a new migration during development

# Lint & typecheck
npm run lint
npm run typecheck      # react-router typegen && tsc --noEmit

# Docker (production-like)
npm run docker-start   # setup + start
```

Node >=20.19 or >=22.12 is required.

## Architecture Overview

**Cart Ninja** is a Shopify embedded app (React Router v7 + Shopify Polaris) that replaces the default storefront cart with a feature-rich slide-out drawer. It is a two-part system:

### 1. Admin App (`/app`)

Built with React Router (file-system routing via `@react-router/fs-routes`). All routes live in [app/routes/](app/routes/).

**Route naming conventions:**
- `app.*` — embedded admin pages (authenticated via `authenticate.admin`)
- `api.*` — internal JSON API endpoints consumed by both the admin UI and the Theme Extension
- `webhooks.*` — Shopify webhook handlers
- Files named `*.php.jsx` — legacy proxy routes that mirror PHP backend endpoints

**Key admin pages:**
| Route | Purpose |
|---|---|
| `app._index` | Dashboard (analytics snapshot + onboarding checklist) |
| `app.cartdrawer` | Cart Drawer visual editor |
| `app.fbt` | Frequently Bought Together widget config |
| `app.coupons` / `app.productwidget` | Coupon creator & coupon banner |
| `app.upsell` | AI-powered upsell rule builder |
| `app.bundles` | "Combo Forge" bundle page builder |
| `app.analytics` | Full analytics dashboard (Recharts) |
| `app.billing` / `app.subscribe` | Shopify billing / plan management |

**Root layout** ([app/routes/app.jsx](app/routes/app.jsx)) wraps all `app.*` routes with `ShopifyAppProvider`, `PolarisAppProvider`, `CurrencyProvider`, `PlanProvider`, and renders the persistent `AiAgentFloating` chat bubble.

**Shopify authentication** is centralised in [app/shopify.server.js](app/shopify.server.js). Every server loader/action that needs admin API access calls `authenticate.admin(request)`.

**Database** is Prisma with SQLite for development (`prisma/dev.sqlite`) and MySQL in production. The schema ([prisma/schema.prisma](prisma/schema.prisma)) covers:
- `Session` — Shopify OAuth sessions (managed by `@shopify/shopify-app-session-storage-prisma`)
- `WidgetSettings` — per-shop JSON blobs for cart drawer, coupons, FBT, progress bar, and upsell
- `UpsellRule` — structured upsell rule records with trigger/exclusion product/collection arrays stored as JSON strings
- `ComboTemplate` / `ComboAnalytic` / `ComboSubscription` / `ComboAIUsage` — Combo Forge bundle builder models

**Prisma client singleton** is in [app/db.server.js](app/db.server.js) — reused across HMR reloads in dev via `global.prismaGlobal`.

### 2. Theme Extension (`/extensions/cart-drawer`)

Type: `theme` — injected into the merchant's Shopify storefront as App Blocks.

- **Blocks** (`blocks/`): `cart_drawer.liquid`, `coupon_slider.liquid`, `Fbt.liquid`, `star_rating.liquid`
- **Assets** (`assets/`): Vanilla JS + CSS bundles. The main cart drawer logic lives in `cart_drawer.js` / `cartdrawer.js`.
- The extension fetches runtime config from the admin app's `/api/cartdrawer-config` endpoint (the `app_proxy` is configured in `shopify.app.toml` pointing to `https://cartdrawer.fly.dev`).

### 3. PHP Backend (`/php_backend` + `https://int.thecartninja.com`)

A separate hosted PHP service acts as a secondary persistence and analytics layer. The Node app pushes data to it via fire-and-forget `fetch()` calls (e.g., to `save_cart_drawer.php`, `analytics.php`, `install_shop.php`). The PHP backend uses MySQL (`u218702675_cartdrawer`).

The constant `EXTERNAL_CART_API = "https://int.thecartninja.com/save_cart_drawer.php"` in [app/routes/api.cartdrawer-config.jsx](app/routes/api.cartdrawer-config.jsx) is the single source of truth for that URL. The Node app also maintains a local fallback JSON file (`cartdrawer-config-data.json`) for when the external API is unreachable.

### 4. Context & Shared Utilities

- **`CurrencyContext`** ([app/components/CurrencyContext.jsx](app/components/CurrencyContext.jsx)) — provides `{ symbol, code }` shop currency, fetched server-side in the root loader via `getShopCurrencySymbol(admin)`.
- **`PlanContext`** ([app/components/PlanContext.jsx](app/components/PlanContext.jsx)) — provides `isPro` boolean derived from Shopify active subscription check in the root loader.
- **`CartEditorContext`** ([app/context/CartEditorContext.jsx](app/context/CartEditorContext.jsx)) — local state for the cart drawer editor page.
- Currency formatting: `app/utils/currency.server.js` (server-only) and `app/utils/currency.shared.js` (isomorphic).

### Data Flow

1. Merchant saves settings in the Polaris dashboard → `action` in `api.cartdrawer-config.jsx` persists to Prisma **and** fires a push to the PHP backend.
2. The Theme Extension's Liquid blocks load JS assets, which call `/api/cartdrawer-config?shop=…` (via the app proxy) to hydrate widget settings.
3. Analytics events (clicks, revenue) are tracked in the PHP backend and surfaced back through `/api/analytics` in the admin app.

## Environment Variables

Required in `.env` for local dev (populated by `shopify app dev`):
- `SHOPIFY_API_KEY`
- `SHOPIFY_API_SECRET`
- `SHOPIFY_APP_URL`
- `SCOPES`
- `DATABASE_URL` (for MySQL in production; SQLite is file-based by default)

## Shopify API Version

Currently pinned to **October 2025** (`ApiVersion.October25`) in [app/shopify.server.js](app/shopify.server.js) and webhooks API version `2026-04` in [shopify.app.toml](shopify.app.toml).
