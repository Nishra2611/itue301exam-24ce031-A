import { STATUS_COLORS } from '../utils/parcelMeta.js';
import { ZapIcon } from './Icons.jsx';

export function StatusBadge({ status }) {
  const colors = STATUS_COLORS[status] || STATUS_COLORS.cancelled;
  return (
    <span className="pill" style={{ background: colors.bg, color: colors.fg }}>
      <span className="pill__dot" style={{ background: colors.dot }} aria-hidden="true" />
      {status}
    </span>
  );
}

export function ServiceBadge({ serviceType }) {
  if (serviceType === 'express') {
    return (
      <span className="tag-express">
        <ZapIcon size={11} />
        EXPRESS
      </span>
    );
  }
  return <span className="tag-standard">Standard</span>;
}
