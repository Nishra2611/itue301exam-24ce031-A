import { CheckCircleIcon, CheckIcon, ClockIcon, MapPinIcon, PackageIcon, TruckIcon, XIcon } from './Icons.jsx';

const STEPS = [
  { key: 'booked', label: 'Booked', desc: 'Registered at origin hub', Icon: PackageIcon },
  { key: 'in-transit', label: 'In transit', desc: 'Moving along regional route', Icon: TruckIcon },
  { key: 'out-for-delivery', label: 'Out for delivery', desc: 'With local courier', Icon: MapPinIcon },
  { key: 'delivered', label: 'Delivered', desc: 'Handed over safely', Icon: CheckCircleIcon },
];

/**
 * Draws the 4-stop delivery progress tracker.
 * Supports `variant="compact"` (cards) and `variant="detailed"` (Track Parcel & Detail Drawer).
 */
export default function ProgressTrack({ status, variant = 'compact' }) {
  if (status === 'cancelled') {
    return (
      <p className="track--cancelled">
        <XIcon size={14} />
        Cancelled before pickup
      </p>
    );
  }

  const current = STEPS.findIndex((s) => s.key === status);

  if (variant === 'detailed') {
    return (
      <ol className="track-detailed" aria-label={`Delivery progress: ${status}`}>
        {STEPS.map((s, i) => {
          const isDone = i < current || (status === 'delivered' && i === current);
          const isCurrent = i === current && status !== 'delivered';
          const cls = isDone ? 'is-done' : isCurrent ? 'is-current' : '';
          const Icon = isDone ? CheckIcon : s.Icon || ClockIcon;
          return (
            <li key={s.key} className={cls} aria-current={i === current ? 'step' : undefined}>
              <span className="track-detailed__node" aria-hidden="true">
                <Icon size={18} />
              </span>
              <span className="track-detailed__title">{s.label}</span>
              <span className="track-detailed__desc">{s.desc}</span>
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <ol className="track" aria-label={`Progress: ${status}`}>
      {STEPS.map((s, i) => {
        const isDone = i < current;
        const isCurrent = i === current;
        return (
          <li
            key={s.key}
            className={isDone ? 'is-done' : isCurrent ? 'is-current' : ''}
            aria-current={isCurrent ? 'step' : undefined}
          >
            <span className="track__dot" aria-hidden="true">
              {isDone && <CheckIcon size={10} />}
            </span>
            <span className="track__label">{s.label}</span>
          </li>
        );
      })}
    </ol>
  );
}
