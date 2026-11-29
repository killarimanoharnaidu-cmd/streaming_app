// Procedural, original artwork generator. No third-party or copyrighted posters are used:
// every poster/backdrop is generated deterministically from the title's id + hue.

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed) {
  let s = seed || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function hsl(h, s, l, a = 1) {
  return `hsla(${((h % 360) + 360) % 360}, ${s}%, ${l}%, ${a})`;
}

function wrapTitle(title, maxChars) {
  const words = String(title).split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > maxChars && line) {
      lines.push(line.trim());
      line = word;
    } else {
      line = `${line} ${word}`;
    }
  }
  if (line.trim()) lines.push(line.trim());
  return lines.slice(0, 3);
}

export function logoSvg(size = 512) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#5b8cff"/><stop offset="0.55" stop-color="#8b5cf6"/><stop offset="1" stop-color="#ff4d8d"/>
    </linearGradient>
  </defs>
  <rect width="${size}" height="${size}" rx="${size * 0.24}" fill="#06070d"/>
  <rect x="${size * 0.06}" y="${size * 0.06}" width="${size * 0.88}" height="${size * 0.88}" rx="${size * 0.2}" fill="url(#g)" opacity="0.18"/>
  <path d="M${size * 0.38} ${size * 0.29} L${size * 0.74} ${size * 0.5} L${size * 0.38} ${size * 0.71} Z" fill="url(#g)"/>
  <circle cx="${size * 0.5}" cy="${size * 0.5}" r="${size * 0.4}" fill="none" stroke="url(#g)" stroke-width="${size * 0.035}" opacity="0.55"/>
</svg>`;
}

export function artworkSvg(item, kind = 'poster') {
  const seed = hash(item.id + kind);
  const rand = rng(seed);
  const w = kind === 'backdrop' ? 1600 : 600;
  const h = kind === 'backdrop' ? 900 : 900;
  const hue = item.hue ?? seed % 360;
  const hue2 = (hue + 40 + Math.floor(rand() * 90)) % 360;
  const blobs = [];
  const count = kind === 'backdrop' ? 9 : 7;
  for (let i = 0; i < count; i += 1) {
    const cx = rand() * w;
    const cy = rand() * h;
    const r = (0.12 + rand() * 0.32) * Math.min(w, h);
    const bh = i % 2 === 0 ? hue : hue2;
    blobs.push(
      `<circle cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="${r.toFixed(0)}" fill="${hsl(bh + rand() * 30, 85, 55, (0.18 + rand() * 0.3).toFixed(2))}" filter="url(#soft)"/>`,
    );
  }
  const bars = [];
  for (let i = 0; i < 5; i += 1) {
    const y = rand() * h;
    bars.push(
      `<rect x="0" y="${y.toFixed(0)}" width="${w}" height="${(1 + rand() * 2).toFixed(1)}" fill="${hsl(hue2, 90, 70, 0.16)}"/>`,
    );
  }
  const rings = [];
  for (let i = 0; i < 3; i += 1) {
    rings.push(
      `<circle cx="${(w * (0.2 + rand() * 0.6)).toFixed(0)}" cy="${(h * (0.15 + rand() * 0.6)).toFixed(0)}" r="${(40 + rand() * 180).toFixed(0)}" fill="none" stroke="${hsl(hue + 180, 95, 75, 0.22)}" stroke-width="2"/>`,
    );
  }

  const titleSize = kind === 'backdrop' ? 74 : 58;
  const maxChars = kind === 'backdrop' ? 18 : 14;
  const lines = wrapTitle(item.title, maxChars);
  const textX = kind === 'backdrop' ? 96 : 48;
  const baseY = kind === 'backdrop' ? h * 0.62 : h * 0.72;
  const titleSvg = lines
    .map(
      (line, i) =>
        `<text x="${textX}" y="${(baseY + i * titleSize * 1.05).toFixed(0)}" font-family="Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif" font-size="${titleSize}" font-weight="800" fill="#ffffff" letter-spacing="-1.5">${esc(line)}</text>`,
    )
    .join('');

  const meta = `${item.year || ''}${item.type === 'series' ? ' · Series' : ' · Film'}${item.rating ? ` · ★ ${item.rating}` : ''}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(item.title)} artwork">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${hsl(hue, 62, 12)}"/>
      <stop offset="0.5" stop-color="${hsl(hue2, 58, 8)}"/>
      <stop offset="1" stop-color="#05060b"/>
    </linearGradient>
    <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0.35" stop-color="rgba(0,0,0,0)"/>
      <stop offset="1" stop-color="rgba(3,4,8,0.92)"/>
    </linearGradient>
    <filter id="soft" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="55"/>
    </filter>
    <pattern id="grid" width="42" height="42" patternUnits="userSpaceOnUse">
      <path d="M42 0H0V42" fill="none" stroke="rgba(255,255,255,0.045)" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  ${blobs.join('')}
  ${bars.join('')}
  ${rings.join('')}
  <rect width="${w}" height="${h}" fill="url(#grid)"/>
  <rect width="${w}" height="${h}" fill="url(#shade)"/>
  <g opacity="0.85">
    <rect x="${textX}" y="${(baseY - titleSize - 46).toFixed(0)}" width="${(item.type === 'series' ? 108 : 86)}" height="30" rx="15" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.22)"/>
    <text x="${textX + 14}" y="${(baseY - titleSize - 25).toFixed(0)}" font-family="Inter, system-ui, sans-serif" font-size="15" font-weight="700" fill="rgba(255,255,255,0.92)" letter-spacing="1.6">${item.type === 'series' ? 'SERIES' : 'FILM'}</text>
  </g>
  ${titleSvg}
  <text x="${textX}" y="${(baseY + lines.length * titleSize * 1.05 + 12).toFixed(0)}" font-family="Inter, system-ui, sans-serif" font-size="22" font-weight="500" fill="rgba(255,255,255,0.66)">${esc(meta)}</text>
  <text x="${textX}" y="${h - 34}" font-family="Inter, system-ui, sans-serif" font-size="18" font-weight="700" fill="rgba(255,255,255,0.5)" letter-spacing="3">NOVAPLAY</text>
</svg>`;
}
