// Icons as inline SVG. They take the color of the text around them.

const svg = (body, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${body}</svg>`;
const solid = (body) => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${body}</svg>`;

export const icons = {
  play: solid('<path d="M7 4.6v14.8a1.2 1.2 0 0 0 1.8 1L20.4 13a1.2 1.2 0 0 0 0-2L8.8 3.6A1.2 1.2 0 0 0 7 4.6z"/>'),
  pause: solid('<rect x="5" y="4" width="5" height="16" rx="1.6"/><rect x="14" y="4" width="5" height="16" rx="1.6"/>'),
  step: solid('<path d="M5 5v14a1.1 1.1 0 0 0 1.7.9L16 13.9a1.1 1.1 0 0 0 0-1.8L6.7 4.1A1.1 1.1 0 0 0 5 5z"/><rect x="17" y="4" width="3.4" height="16" rx="1.4"/>'),
  reset: svg('<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v5h5"/>'),
  star: solid('<path d="M12 2.2l2.95 6.2 6.75.92-4.93 4.7 1.24 6.72L12 17.5l-6.01 3.24 1.24-6.72L2.3 9.32l6.75-.92z"/>'),
  lock: solid('<path d="M7.5 10V7.5a4.5 4.5 0 0 1 9 0V10h.7A1.8 1.8 0 0 1 19 11.8v7.4a1.8 1.8 0 0 1-1.8 1.8H6.8A1.8 1.8 0 0 1 5 19.200v-7.4A1.8 1.8 0 0 1 6.800 10zm2.200 0h4.600V7.500a2.300 2.300 0 0 0-4.600 0z"/>'),
  bulb: svg('<path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.800c.6.5 1 1.200 1 2v.2h5.200v-.2c0-.8.4-1.500 1-2A6 6 0 0 0 12 3z"/>'),
  book: svg('<path d="M12 6.500C10.300 5.200 7.800 4.600 4 4.800v13.400c3.800-.2 6.300.4 8 1.700"/><path d="M12 6.500c1.700-1.300 4.200-1.900 8-1.700v13.400c-3.800-.2-6.300.4-8 1.700z"/>'),
  sound: svg('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="currentColor"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6"/><path d="M18 6.500a7.800 7.800 0 0 1 0 11"/>'),
  mute: svg('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="currentColor"/><path d="M16 9.500l5 5"/><path d="M21 9.500l-5 5"/>'),
  map: svg('<path d="M9 4.500L3.500 6.500v13L9 17.500l6 2 5.500-2v-13L15 6.500z"/><path d="M9 4.500v13"/><path d="M15 6.500v13"/>'),
  left: svg('<path d="M14.500 5l-7 7 7 7"/>'),
  right: svg('<path d="M9.500 5l7 7-7 7"/>'),
  check: svg('<path d="M4.500 12.500l5 5 10-11"/>', 'stroke-width="3"'),
  cross: svg('<path d="M6 6l12 12"/><path d="M18 6L6 18"/>', 'stroke-width="3"'),
  camera: svg('<circle cx="12" cy="12" r="3.200"/><path d="M12 3v3"/><path d="M12 18v3"/><path d="M3 12h3"/><path d="M18 12h3"/>'),
  crystal: solid('<path d="M12 2l6.500 8.500L12 22 5.500 10.500z"/><path d="M12 2l-2.200 8.500L12 22l2.200-11.500z" fill="#fff" opacity=".35"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M5.600 18.400l1.800-1.800M16.600 7.400l1.800-1.800"/>'),
  home: svg('<path d="M4 11.500L12 4.500l8 7"/><path d="M6.500 10.500V19.500h11V10.500"/>'),
  print: svg('<path d="M7 8.500V4h10v4.500"/><rect x="4" y="8.500" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>'),
  trash: svg('<path d="M5 7h14"/><path d="M9.500 7V4.500h5V7"/><path d="M7 7l1 13h8l1-13"/>'),
  pencil: svg('<path d="M4.500 19.500l1-4L16 5l3 3L8.500 18.500z"/>'),
  flag: svg('<path d="M6 21V4"/><path d="M6 5h11l-2.500 4L17 13H6" fill="currentColor"/>'),
  speed1: solid('<path d="M8 6.500v11l9-5.500z"/>'),
  speed2: solid('<path d="M4 6.500v11l8-5.500zM12.500 6.500v11l8-5.500z"/>'),
  speed3: solid('<path d="M2 7v10l6.500-5zM9 7v10l6.500-5zM16 7v10l6.500-5z"/>'),
  swing: svg('<path d="M5 20V8a7 7 0 0 1 14 0v12"/><path d="M9 20v-6h6v6"/>'),
  robot: svg('<rect x="4.500" y="8" width="15" height="11" rx="3.500"/><path d="M12 8V5"/><circle cx="12" cy="4" r="1.200" fill="currentColor"/><path d="M9.200 12.500v2M14.800 12.500v2"/>'),
};

// A row of three stars, some of them filled.
export function starsHtml(count, total = 3) {
  let html = '<span class="stars">';
  for (let i = 0; i < total; i++) html += `<span class="${i < count ? 'star-on' : 'star-off'}">${icons.star}</span>`;
  return html + '</span>';
}
