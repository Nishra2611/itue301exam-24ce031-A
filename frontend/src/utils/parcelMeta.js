// Shared status color map, ETA calculation, and timeline milestone derivation
// Keeps exact backend status keys ('booked', 'in-transit', 'out-for-delivery', 'delivered', 'cancelled').

export const STATUS_FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];

export const STATUS_COLORS = {
  booked: { bg: '#E3EEFB', fg: '#1D4F91', dot: '#2F6FD0' },
  'in-transit': { bg: '#FDF1DF', fg: '#8A4B05', dot: '#D98218' },
  'out-for-delivery': { bg: '#E0F0EB', fg: '#145347', dot: '#247A67' },
  delivered: { bg: '#DFF1E6', fg: '#176034', dot: '#268C4E' },
  cancelled: { bg: '#E7EAEC', fg: '#4B5963', dot: '#8A96A0' },
};

export const STATUS_LABELS = {
  booked: 'Booked',
  'in-transit': 'In transit',
  'out-for-delivery': 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function formatShortDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Derives an illustrative estimated delivery label from parcel metadata.
 */
export function getEstimatedDelivery(parcel) {
  if (!parcel) return '—';
  if (parcel.status === 'delivered') {
    return `Delivered on ${formatShortDate(parcel.updatedAt || parcel.createdAt)}`;
  }
  if (parcel.status === 'cancelled') {
    return 'Cancelled before dispatch';
  }
  const base = parcel.createdAt ? new Date(parcel.createdAt) : new Date();
  const days = parcel.serviceType === 'express' ? 2 : 4;
  const eta = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
  return `Est. ${eta.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}`;
}

/**
 * Builds a chronological delivery timeline derived from the parcel's actual status and timestamps.
 */
export function buildDeliveryTimeline(parcel) {
  if (!parcel) return [];
  const originName = parcel.originHubId?.name || parcel.originHub?.name || 'Origin hub';
  const originCity = parcel.originHubId?.city || parcel.originHub?.city;
  const hubLabel = originCity ? `${originName} (${originCity})` : originName;

  if (parcel.status === 'cancelled') {
    return [
      {
        key: 'booked',
        title: 'Booking registered',
        description: `Parcel scheduled for collection at ${hubLabel}.`,
        time: formatDateTime(parcel.createdAt),
        state: 'done',
      },
      {
        key: 'cancelled',
        title: 'Booking cancelled',
        description: 'Cancelled by customer prior to hub pickup.',
        time: formatDateTime(parcel.updatedAt),
        state: 'current',
      },
    ];
  }

  const idx = STATUS_FLOW.indexOf(parcel.status);
  const steps = [
    {
      key: 'booked',
      title: 'Parcel booked',
      description: `Order confirmed for drop-off at ${hubLabel}.`,
      time: formatDateTime(parcel.createdAt),
    },
    {
      key: 'in-transit',
      title: 'Dispatched & in transit',
      description: `Departed ${originName} toward ${parcel.destinationCity}.`,
      time: idx === 1 ? formatDateTime(parcel.updatedAt) : idx > 1 ? 'Completed' : 'Pending hub dispatch',
    },
    {
      key: 'out-for-delivery',
      title: 'Out for delivery',
      description: `Assigned to regional courier in ${parcel.destinationCity}.`,
      time: idx === 2 ? formatDateTime(parcel.updatedAt) : idx > 2 ? 'Completed' : 'Awaiting local arrival',
    },
    {
      key: 'delivered',
      title: 'Delivered',
      description: `Handed over at destination in ${parcel.destinationCity}.`,
      time: idx === 3 ? formatDateTime(parcel.updatedAt) : getEstimatedDelivery(parcel),
    },
  ];

  return steps.map((step, i) => ({
    ...step,
    state: i < idx ? 'done' : i === idx ? 'current' : 'pending',
  }));
}
