// Small pictures of the five worlds, drawn as SVG. They are used on the map
// and in the story cards.

const frame = (id, top, bottom, inner) => `
<svg viewBox="0 0 200 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs><linearGradient id="sky-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>
  <rect width="200" height="130" fill="url(#sky-${id})"/>
  ${inner}
</svg>`;

const dots = (list, fill, r = 1.6) => list.map(([x, y, rr]) => `<circle cx="${x}" cy="${y}" r="${rr ?? r}" fill="${fill}"/>`).join('');

const ART = {
  louka: () => frame('louka', '#4fb0f2', '#dff5ff', `
    <circle cx="162" cy="30" r="15" fill="#fff4b8"/>
    <ellipse cx="60" cy="38" rx="20" ry="7" fill="#fff" opacity=".85"/><ellipse cx="74" cy="33" rx="13" ry="6" fill="#fff" opacity=".85"/>
    <ellipse cx="40" cy="124" rx="100" ry="42" fill="#7cc444"/>
    <ellipse cx="170" cy="130" rx="90" ry="40" fill="#95dc58"/>
    <ellipse cx="116" cy="112" rx="36" ry="9" fill="#41a6e8"/>
    <ellipse cx="106" cy="111" rx="7" ry="2.4" fill="#4fae3c"/><ellipse cx="128" cy="114" rx="6" ry="2" fill="#4fae3c"/>
    <rect x="37" y="66" width="6" height="22" rx="2" fill="#8a5a2e"/><circle cx="40" cy="58" r="15" fill="#3f9f3a"/><circle cx="50" cy="66" r="9" fill="#56b548"/>
    ${dots([[150, 100], [164, 108], [176, 98], [20, 104], [66, 100]], '#ff8fb1', 2.2)}${dots([[158, 112], [184, 110], [30, 112]], '#ffe14d', 2.2)}`),

  poust: () => frame('poust', '#57b4ee', '#ffe2ad', `
    <circle cx="150" cy="30" r="17" fill="#fff0a8"/>
    <polygon points="42,96 78,44 114,96" fill="#e3aa58"/><polygon points="78,44 114,96 92,96" fill="#c98a3c"/>
    <path d="M0 96 Q50 76 100 94 T200 88 V130 H0z" fill="#f0cc85"/>
    <path d="M0 110 Q60 94 120 110 T200 104 V130 H0z" fill="#e3aa58"/>
    <rect x="151" y="78" width="8" height="26" rx="4" fill="#4f9f55"/><rect x="141" y="84" width="6" height="12" rx="3" fill="#4f9f55"/><rect x="141" y="92" width="14" height="5" rx="2.5" fill="#4f9f55"/>
    <rect x="163" y="80" width="6" height="12" rx="3" fill="#4f9f55"/><rect x="155" y="88" width="14" height="5" rx="2.5" fill="#4f9f55"/>`),

  led: () => frame('led', '#6aa7e6', '#f1f9ff', `
    <polygon points="10,104 56,36 102,104" fill="#cfe9fa"/><polygon points="56,36 70,58 60,54 52,64 44,54" fill="#fff"/>
    <polygon points="78,104 126,50 174,104" fill="#b5dbf5"/><polygon points="126,50 138,64 128,62 120,70 114,63" fill="#fff"/>
    <path d="M0 100 Q60 88 120 100 T200 96 V130 H0z" fill="#f7fcff"/>
    <ellipse cx="150" cy="118" rx="40" ry="8" fill="#2a76b4"/>
    <rect x="32" y="96" width="4" height="9" fill="#6b4a2c"/><polygon points="22,98 34,74 46,98" fill="#2f7d5b"/><polygon points="26,86 34,68 42,86" fill="#2f7d5b"/><polygon points="29,76 34,66 39,76" fill="#fff"/>
    ${dots([[20, 20], [70, 16], [110, 28], [160, 18], [186, 42], [90, 44], [40, 46], [140, 40]], '#fff', 1.8)}`),

  sopka: () => frame('sopka', '#1d0b1e', '#f0641f', `
    <ellipse cx="100" cy="40" rx="46" ry="20" fill="#ff8a1f" opacity=".35"/>
    <polygon points="40,110 82,44 118,44 160,110" fill="#3a3540"/>
    <polygon points="82,44 118,44 112,54 104,50 96,58 88,50" fill="#ffb347"/>
    <path d="M100 52 L98 78 L104 96" stroke="#ff7a1f" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M0 106 Q50 96 100 106 T200 102 V130 H0z" fill="#b02a06"/>
    <path d="M0 116 Q60 108 110 118 T200 112 V130 H0z" fill="#e8601a"/>
    ${dots([[92, 30], [108, 22], [100, 12], [118, 32], [84, 20]], '#ffcf4d', 2)}`),

  vesmir: () => frame('vesmir', '#03041a', '#3b1c63', `
    ${dots([[14, 16], [40, 40], [66, 12], [92, 34], [120, 14], [150, 44], [176, 20], [190, 66], [24, 78], [58, 96], [130, 102], [172, 108], [100, 70, 1], [80, 58, 1], [160, 76, 1], [10, 50, 1]], '#fff', 1.5)}
    <ellipse cx="62" cy="74" rx="46" ry="11" fill="none" stroke="#f3d3a0" stroke-width="5" opacity=".7" transform="rotate(-18 62 74)"/>
    <circle cx="62" cy="74" r="26" fill="#e08a4f"/><path d="M38 66 Q62 58 86 68" stroke="#c9713a" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M24 82 Q62 100 100 66" stroke="#f3d3a0" stroke-width="5" fill="none" opacity=".9" stroke-linecap="round"/>
    <g transform="translate(150 62) rotate(28)"><rect x="-8" y="-16" width="16" height="30" rx="7" fill="#f5f7fb"/><polygon points="-8,-10 0,-28 8,-10" fill="#ff4d5a"/><circle cx="0" cy="-3" r="4.5" fill="#7fdcff"/><polygon points="-8,6 -15,16 -8,14" fill="#ff4d5a"/><polygon points="8,6 15,16 8,14" fill="#ff4d5a"/><polygon points="-5,14 0,27 5,14" fill="#ffb23d"/></g>`),
};

export function worldArt(id) {
  return (ART[id] ?? ART.louka)();
}
