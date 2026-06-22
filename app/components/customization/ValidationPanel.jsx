import { useState } from 'react';
import { Icon } from '@shopify/polaris';
import { AlertCircleIcon, ChevronDownIcon, ChevronUpIcon } from '@shopify/polaris-icons';

/**
 * Collapsible list of blocking issues for the current design, each with a
 * "Fix" link that jumps to the relevant settings section.
 */
export function ValidationPanel({ issues = [], onFix }) {
  const [open, setOpen] = useState(false);
  if (!issues.length) return null;

  return (
    <div className="bac-vpanel">
      <style>{`
.bac-vpanel{margin-bottom:12px;border:1px solid #fed7aa;background:#fffaf3;border-radius:12px;overflow:hidden}
.bac-vpanel-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;cursor:pointer;user-select:none}
.bac-vpanel-title{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;color:#b45309}
.bac-vpanel-title svg{width:16px;height:16px;fill:#d97706}
.bac-vpanel-list{list-style:none;margin:0;padding:0 14px 12px}
.bac-vpanel-item{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 10px;border-radius:8px;background:#fff;border:1px solid #fde7cf;margin-top:8px}
.bac-vpanel-msg{font-size:12.5px;color:#7c2d12}
.bac-vpanel-fix{font-size:12px;font-weight:700;color:#5c6ac4;background:none;border:none;cursor:pointer;white-space:nowrap}
.bac-vpanel-fix:hover{text-decoration:underline}
.bac-vpanel-chev svg{width:18px;height:18px;fill:#b45309}
      `}</style>
      <div className="bac-vpanel-head" onClick={() => setOpen((v) => !v)}>
        <span className="bac-vpanel-title">
          <Icon source={AlertCircleIcon} />
          {issues.length} {issues.length === 1 ? 'issue' : 'issues'} to fix before publishing
        </span>
        <span className="bac-vpanel-chev">
          <Icon source={open ? ChevronUpIcon : ChevronDownIcon} />
        </span>
      </div>
      {open && (
        <ul className="bac-vpanel-list">
          {issues.map((issue) => (
            <li key={issue.id} className="bac-vpanel-item">
              <span className="bac-vpanel-msg">{issue.message}</span>
              <button type="button" className="bac-vpanel-fix" onClick={() => onFix?.(issue)}>
                Fix →
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
