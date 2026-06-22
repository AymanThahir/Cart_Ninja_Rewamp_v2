import { Icon } from '@shopify/polaris';
import { getTheme } from './featureThemes';

/**
 * Full gradient hero banner for landing / report pages.
 *
 * Props:
 *  - feature: theme key (see featureThemes.js)
 *  - title, subtitle
 *  - pill: small uppercase label
 *  - actions: [{ label, onClick, primary }]
 *  - visual: optional React node shown on the right (e.g. a product mockup)
 */
export function FeatureHero({ feature, title, subtitle, pill, actions = [], visual }) {
  const t = getTheme(feature);
  return (
    <div className="ft-hero" style={{ '--ft-from': t.from, '--ft-to': t.to }}>
      <style>{`
.ft-hero{position:relative;overflow:hidden;border-radius:16px;padding:26px 30px;margin-bottom:20px;
  background:linear-gradient(120deg,var(--ft-from) 0%,var(--ft-to) 100%);color:#fff;
  box-shadow:0 12px 30px rgba(16,24,40,.22)}
.ft-hero::after{content:'';position:absolute;right:-60px;top:-60px;width:230px;height:230px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.18) 0%,rgba(255,255,255,0) 70%)}
.ft-hero::before{content:'';position:absolute;right:130px;bottom:-80px;width:200px;height:200px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.12) 0%,rgba(255,255,255,0) 70%)}
.ft-hero-inner{position:relative;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:24px;flex-wrap:wrap}
.ft-hero-icon{width:46px;height:46px;border-radius:13px;background:rgba(255,255,255,.18);display:flex;align-items:center;justify-content:center;backdrop-filter:blur(4px);flex-shrink:0}
.ft-hero-icon svg{width:24px;height:24px;fill:#fff}
.ft-hero-head{display:flex;align-items:center;gap:14px}
.ft-hero-pill{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;background:rgba(255,255,255,.2);padding:4px 11px;border-radius:999px;margin-bottom:10px}
.ft-hero-title{font-size:24px;font-weight:800;line-height:1.15;margin:0;letter-spacing:-.4px}
.ft-hero-sub{font-size:14px;line-height:1.5;color:rgba(255,255,255,.92);max-width:560px;margin-top:6px}
.ft-hero-actions{display:flex;gap:10px;margin-top:16px;flex-wrap:wrap}
.ft-hero-btn{display:inline-flex;align-items:center;gap:7px;font-size:13px;font-weight:700;padding:9px 17px;border-radius:10px;cursor:pointer;border:none;transition:transform .12s ease}
.ft-hero-btn:hover{transform:translateY(-1px)}
.ft-hero-btn--primary{background:#fff;color:#1f2937;box-shadow:0 6px 16px rgba(0,0,0,.18)}
.ft-hero-btn--ghost{background:rgba(255,255,255,.16);color:#fff;border:1px solid rgba(255,255,255,.4)}
.ft-hero-visual{flex-shrink:0}
      `}</style>
      <div className="ft-hero-inner">
        <div>
          {pill && <div className="ft-hero-pill">{pill}</div>}
          <div className="ft-hero-head">
            <div className="ft-hero-icon" aria-hidden="true"><Icon source={t.icon} /></div>
            <div>
              <h1 className="ft-hero-title">{title}</h1>
              {subtitle && <div className="ft-hero-sub">{subtitle}</div>}
            </div>
          </div>
          {actions.length > 0 && (
            <div className="ft-hero-actions">
              {actions.map((a, i) => (
                <button
                  key={i}
                  className={`ft-hero-btn ${a.primary ? 'ft-hero-btn--primary' : 'ft-hero-btn--ghost'}`}
                  onClick={a.onClick}
                >
                  {a.label}
                </button>
              ))}
            </div>
          )}
        </div>
        {visual && <div className="ft-hero-visual" aria-hidden="true">{visual}</div>}
      </div>
    </div>
  );
}
