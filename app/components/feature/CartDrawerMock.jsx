/**
 * Static, self-contained mockup of the Cart Ninja slide-out drawer.
 * Used as the Home hero visual — the product doing its actual job,
 * instead of a decorative emoji. Purely presentational; no props.
 */
export function CartDrawerMock() {
  return (
    <div className="cn-drawer" aria-hidden="true">
      <style>{`
.cn-drawer{width:280px;background:#fff;border-radius:14px;overflow:hidden;
  box-shadow:0 24px 50px rgba(8,11,40,.35),0 2px 0 rgba(255,255,255,.4) inset;
  color:#1a1d29;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif}
.cn-drawer-head{display:flex;align-items:center;justify-content:space-between;padding:13px 15px;border-bottom:1px solid #eef0f3}
.cn-drawer-title{font-family:var(--cn-display);font-size:14px;font-weight:700;letter-spacing:-.01em}
.cn-drawer-x{width:18px;height:18px;border-radius:5px;background:#f1f2f4;display:flex;align-items:center;justify-content:center;font-size:11px;color:#8a8f98}
.cn-drawer-ship{padding:11px 15px 13px}
.cn-drawer-shiptxt{font-size:10.5px;color:#5b616e;margin-bottom:7px}
.cn-drawer-shiptxt b{color:#1a1d29}
.cn-drawer-bar{height:6px;border-radius:999px;background:#eceef1;overflow:hidden}
.cn-drawer-bar i{display:block;height:100%;width:74%;border-radius:999px;background:linear-gradient(90deg,#6366f1,#a855f7)}
.cn-drawer-item{display:flex;gap:10px;padding:0 15px 13px;align-items:center}
.cn-drawer-thumb{width:42px;height:42px;border-radius:9px;flex-shrink:0;background:linear-gradient(135deg,#eef0ff,#f3e8ff);border:1px solid #ececf3}
.cn-drawer-iname{font-size:11.5px;font-weight:600;line-height:1.3}
.cn-drawer-iprice{font-size:11px;color:#6b7280;margin-top:2px}
.cn-drawer-step{display:flex;align-items:center;gap:7px;margin-left:auto}
.cn-drawer-step span{width:19px;height:19px;border-radius:6px;border:1px solid #e3e5e9;display:flex;align-items:center;justify-content:center;font-size:11px;color:#6b7280}
.cn-drawer-step b{font-size:11.5px;min-width:9px;text-align:center}
.cn-drawer-foot{padding:12px 15px 14px;border-top:1px solid #eef0f3;background:#fafbfc}
.cn-drawer-tot{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}
.cn-drawer-totl{font-family:var(--cn-display);font-size:13px;font-weight:700}
.cn-drawer-totv{font-family:var(--cn-display);font-size:14px;font-weight:700}
.cn-drawer-cta{height:38px;border-radius:9px;background:#14172a;color:#fff;display:flex;align-items:center;justify-content:center;
  font-size:12.5px;font-weight:700;font-family:var(--cn-display);letter-spacing:.01em}
      `}</style>
      <div className="cn-drawer-head">
        <div className="cn-drawer-title">Your cart · 2</div>
        <div className="cn-drawer-x">✕</div>
      </div>
      <div className="cn-drawer-ship">
        <div className="cn-drawer-shiptxt">You're <b>$18 away</b> from free shipping</div>
        <div className="cn-drawer-bar"><i /></div>
      </div>
      <div className="cn-drawer-item">
        <div className="cn-drawer-thumb" />
        <div>
          <div className="cn-drawer-iname">Everyday Tote</div>
          <div className="cn-drawer-iprice">$82.00</div>
        </div>
        <div className="cn-drawer-step"><span>−</span><b>1</b><span>+</span></div>
      </div>
      <div className="cn-drawer-foot">
        <div className="cn-drawer-tot">
          <span className="cn-drawer-totl">Subtotal</span>
          <span className="cn-drawer-totv">$82.00</span>
        </div>
        <div className="cn-drawer-cta">Checkout →</div>
      </div>
    </div>
  );
}
