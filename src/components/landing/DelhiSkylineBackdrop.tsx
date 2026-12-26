export function DelhiSkylineBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 z-0 overflow-hidden"
    >
      {/* Subtle India Gate, urban skyline, and soft green foliage silhouettes */}
      <svg
        viewBox="0 0 1440 210"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMax slice"
        className="h-32 w-full sm:h-40 lg:h-48"
      >
        <defs>
          <linearGradient id="dl-skyline-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0F1E3A" stopOpacity="0.03" />
            <stop offset="100%" stopColor="#0F1E3A" stopOpacity="0.1" />
          </linearGradient>
          <linearGradient id="dl-foliage-left" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#115E48" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#115E48" stopOpacity="0.05" />
          </linearGradient>
        </defs>

        {/* Distant Delhi NCR skyline blocks */}
        <g fill="url(#dl-skyline-fade)">
          <rect x="40" y="148" width="46" height="62" rx="3" />
          <rect x="96" y="132" width="38" height="78" rx="3" />
          <rect x="148" y="156" width="52" height="54" rx="3" />
          <rect x="214" y="120" width="44" height="90" rx="3" />
          <rect x="270" y="142" width="58" height="68" rx="3" />
          <rect x="342" y="160" width="42" height="50" rx="3" />

          <rect x="430" y="150" width="60" height="60" rx="3" />
          <rect x="506" y="136" width="44" height="74" rx="3" />
          <rect x="564" y="158" width="54" height="52" rx="3" />

          {/* Civic dome silhouette */}
          <path d="M676 164 C676 130, 724 130, 724 164 Z" />
          <rect x="656" y="162" width="88" height="48" rx="2" />
          <rect x="698" y="118" width="4" height="16" rx="2" />

          <rect x="780" y="148" width="52" height="62" rx="3" />
          <rect x="846" y="130" width="42" height="80" rx="3" />
          <rect x="902" y="156" width="56" height="54" rx="3" />
          <rect x="972" y="138" width="46" height="72" rx="3" />

          {/* Iconic India Gate-inspired memorial arch silhouette */}
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M1076 90 H1164 V100 H1172 V110 H1158 V210 H1082 V110 H1068 V100 H1076 Z M1098 210 V148 C1098 130, 1142 130, 1142 148 V210 Z"
          />
          <rect x="1090" y="80" width="60" height="10" rx="2" />

          <rect x="1196" y="144" width="48" height="66" rx="3" />
          <rect x="1256" y="128" width="54" height="82" rx="3" />
          <rect x="1324" y="152" width="44" height="58" rx="3" />
          <rect x="1378" y="138" width="62" height="72" rx="3" />
        </g>

        {/* Soft flanking foliage silhouettes */}
        <g fill="url(#dl-foliage-left)">
          <circle cx="18" cy="196" r="42" />
          <circle cx="72" cy="204" r="32" />
          <circle cx="122" cy="210" r="24" />
          <circle cx="1312" cy="210" r="26" />
          <circle cx="1364" cy="200" r="36" />
          <circle cx="1420" cy="192" r="46" />
        </g>
      </svg>
    </div>
  );
}
