// Flowing abstract delivery route graphics and organic section accents.

export function FlowingPageBackdrop() {
  return (
    <div className="page-backdrop" aria-hidden="true">
      <svg viewBox="0 0 1440 420" preserveAspectRatio="none" fill="none">
        {/* Soft organic sage ribbon */}
        <path
          d="M-60 280 C 220 120, 480 340, 780 180 C 1050 40, 1280 210, 1500 90"
          stroke="url(#ribbonSage)"
          strokeWidth="44"
          strokeLinecap="round"
          opacity="0.22"
        />
        {/* Crisp dashed courier trajectory */}
        <path
          d="M-40 245 C 230 95, 490 315, 790 155 C 1060 15, 1290 185, 1500 65"
          stroke="#173D32"
          strokeWidth="1.5"
          strokeDasharray="6 8"
          opacity="0.16"
        />
        {/* Warm apricot secondary arc */}
        <path
          d="M120 390 C 440 270, 740 390, 1080 230 C 1260 145, 1380 190, 1500 160"
          stroke="#E9A16B"
          strokeWidth="18"
          strokeLinecap="round"
          opacity="0.14"
        />
        <circle cx="495" cy="242" r="5" fill="#173D32" opacity="0.22" />
        <circle cx="790" cy="155" r="7" fill="#D4F15A" stroke="#173D32" strokeWidth="2" opacity="0.7" />
        <circle cx="1145" cy="96" r="5" fill="#E9A16B" opacity="0.55" />
        <defs>
          <linearGradient id="ribbonSage" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#B9D9A8" />
            <stop offset="55%" stopColor="#E9A16B" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#B9D9A8" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

/**
 * Art-directed SVG flowing route visualization for the Track Parcel journey card.
 */
export function DeliveryJourneyArc({ status, originCity = 'Origin Hub', destinationCity = 'Destination' }) {
  const stepMap = { booked: 0, 'in-transit': 1, 'out-for-delivery': 2, delivered: 3, cancelled: -1 };
  const idx = stepMap[status] ?? 0;

  const nodes = [
    { x: 64, y: 78, label: originCity },
    { x: 248, y: 34, label: 'Transit' },
    { x: 432, y: 74, label: 'Courier' },
    { x: 616, y: 36, label: destinationCity },
  ];

  // Segment path fragments for progressive illumination
  const fullPath = 'M 64 78 C 145 78, 165 34, 248 34 C 330 34, 350 74, 432 74 C 515 74, 535 36, 616 36';
  const seg1 = 'M 64 78 C 145 78, 165 34, 248 34';
  const seg2 = 'M 64 78 C 145 78, 165 34, 248 34 C 330 34, 350 74, 432 74';

  const activePath = idx >= 3 ? fullPath : idx === 2 ? seg2 : idx === 1 ? seg1 : null;

  return (
    <div className="journey-arc" aria-hidden="true">
      <svg viewBox="0 0 680 112" width="100%" height="auto" fill="none">
        {/* Subtle coordinate dots */}
        <path d="M24 24h632M24 56h632M24 88h632" stroke="rgba(244,235,221,0.08)" strokeWidth="1" />

        {/* Base route track */}
        <path
          d={fullPath}
          stroke="rgba(244, 235, 221, 0.22)"
          strokeWidth="3"
          strokeDasharray="6 6"
          strokeLinecap="round"
        />

        {/* Completed route illumination */}
        {activePath && (
          <path
            d={activePath}
            stroke="url(#journeyLime)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        )}

        {nodes.map((node, i) => {
          const isCancelled = idx === -1;
          const isDone = !isCancelled && i < idx;
          const isCurrent = !isCancelled && i === idx;
          const fill = isCancelled
            ? '#5A665F'
            : isCurrent
              ? '#D4F15A'
              : isDone
                ? '#B9D9A8'
                : '#173D32';
          const stroke = isCancelled
            ? 'rgba(244,235,221,0.3)'
            : isDone || isCurrent
              ? '#D4F15A'
              : 'rgba(244,235,221,0.45)';

          return (
            <g key={node.label}>
              {isCurrent && (
                <circle cx={node.x} cy={node.y} r="14" fill="rgba(212, 241, 90, 0.22)" />
              )}
              <circle cx={node.x} cy={node.y} r="7" fill={fill} stroke={stroke} strokeWidth="2.5" />
              <text
                x={node.x}
                y={node.y > 55 ? node.y + 22 : node.y - 14}
                textAnchor="middle"
                fill={isCurrent ? '#D4F15A' : 'rgba(244, 235, 221, 0.78)'}
                fontSize="10.5"
                fontWeight={isCurrent ? '600' : '500'}
                fontFamily="IBM Plex Mono, monospace"
              >
                {node.label.length > 14 ? `${node.label.slice(0, 13)}…` : node.label.toUpperCase()}
              </text>
            </g>
          );
        })}

        <defs>
          <linearGradient id="journeyLime" x1="64" y1="0" x2="616" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#B9D9A8" />
            <stop offset="65%" stopColor="#D4F15A" />
            <stop offset="100%" stopColor="#E9A16B" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}
