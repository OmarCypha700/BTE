// Original placeholder drawings. They are not real products and are replaced
// by verified product photography later.

// The screens follow the brand colour.
const body = "#2b3444";
const metal = "#aab3c2";

function Phone() {
  return (
    <g>
      <rect x="66" y="12" width="68" height="136" rx="14" fill={body} />
      <rect x="71" y="17" width="58" height="126" rx="10" className="fill-brand-dark" />
      <path d="M71 105c22-8 30-40 58-52v80c0 6-4 10-10 10H81c-6 0-10-4-10-10z" className="fill-brand" />
      <rect x="88" y="22" width="24" height="7" rx="3.5" fill={body} />
    </g>
  );
}

function Laptop() {
  return (
    <g>
      <rect x="30" y="28" width="140" height="92" rx="7" fill={body} />
      <rect x="36" y="34" width="128" height="80" rx="2" className="fill-brand-dark" />
      <path d="M36 98c40-6 66-50 128-54v68a2 2 0 0 1-2 2H38a2 2 0 0 1-2-2z" className="fill-brand" />
      <path d="M12 122h176l-6 8a6 6 0 0 1-5 2H23a6 6 0 0 1-5-2z" fill={metal} />
      <rect x="84" y="122" width="32" height="4" rx="2" fill="#8b95a7" />
    </g>
  );
}

function Tablet() {
  return (
    <g>
      <rect x="46" y="16" width="108" height="128" rx="12" fill={body} />
      <rect x="53" y="23" width="94" height="114" rx="5" className="fill-brand-dark" />
      <path d="M53 110c30 0 50-56 94-66v88a5 5 0 0 1-5 5H58a5 5 0 0 1-5-5z" className="fill-brand" />
    </g>
  );
}

const shapes = { phone: Phone, laptop: Laptop, tablet: Tablet };

export function DeviceArt({ kind, className = "" }) {
  const Shape = shapes[kind] ?? Phone;
  return (
    <svg viewBox="0 0 200 160" aria-hidden="true" focusable="false" className={className}>
      <Shape />
    </svg>
  );
}

export function HeroArt({ className = "" }) {
  return (
    <svg viewBox="0 0 400 240" aria-hidden="true" focusable="false" className={className}>
      <ellipse cx="200" cy="212" rx="180" ry="14" fill="#dfe4ec" />
      <g transform="translate(20 -10) scale(1.65)">
        <Laptop />
      </g>
      <g transform="translate(148 30) scale(1.22)">
        <Phone />
      </g>
      <g transform="translate(-20 104) scale(0.74)">
        <Tablet />
      </g>
    </svg>
  );
}
