// Fling portraits: a face is put together from drawn parts, so every card has a picture without any image service.
// face(look, seed) returns an SVG string. Unknown or missing parts fall back to a pick seeded by the name.

export const SKIN = { fair: ['#fde3d0', '#f3c4a8'], light: ['#f8d3b5', '#eab590'], tan: ['#efc39c', '#dba77c'] };
export const SHAPES = ['oval', 'sharp', 'square'];
const HEAD = { oval: 'M60 94c0-34 16-50 40-50s40 16 40 50c0 28-16 50-40 54-24-4-40-26-40-54z', sharp: 'M60 92c0-32 16-48 40-48s40 16 40 48c0 20-7 34-19 46l-21 14-21-14c-12-12-19-26-19-46z', square: 'M60 92c0-32 16-48 40-48s40 16 40 48v12c0 18-9 32-23 39-11 5-23 5-34 0-14-7-23-21-23-39z' };
export const HAIR_COLOR = { black: '#23212b', darkbrown: '#3d2b25', brown: '#6b4630', blond: '#e3bf74', silver: '#c9ced9', white: '#f1f0f4', red: '#b3402f', blue: '#3f5d9c', pink: '#e59ab4', green: '#4f7d62', purple: '#6c4d94' };
export const EYE_COLOR = { black: '#2a2630', brown: '#6a4226', blue: '#3b74c4', green: '#3d8a5c', gray: '#70798a', gold: '#c9922c', red: '#b8323a', violet: '#7a4fb3' };
export const CLOTH = { black: '#2b2b33', white: '#f4f2ee', navy: '#2c3a5e', gray: '#8b8f9a', beige: '#d9c3a3', red: '#a8323a', green: '#3f6b52', blue: '#4a78b8', pink: '#e7a3b6', purple: '#5d4a86', brown: '#7a5338' };
export const HAIRS = ['short', 'parted', 'messy', 'slick', 'buzz', 'curly', 'long', 'ponytail'];
export const EYES = ['soft', 'sharp', 'sleepy', 'round', 'smile'];
export const MOUTHS = ['smile', 'smirk', 'flat', 'grin'];
export const OUTFITS = ['tee', 'hoodie', 'shirt', 'suit', 'knit', 'jacket', 'uniform', 'noble', 'armor', 'robe', 'cloak', 'wrap'];
export const EXTRAS = ['glasses', 'earring', 'stubble', 'scar', 'mole', 'blush'];

const hash = (s) => { let h = 7; for (const ch of String(s ?? '')) h = (h * 31 + ch.codePointAt(0)) >>> 0; return h; };
const pick = (v, list, seed, salt) => (list.includes(v) ? v : list[hash(`${seed}${salt}`) % list.length]);
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (c) => Math.max(0, Math.min(255, Math.round(c * k))); return `#${[n >> 16, (n >> 8) & 255, n & 255].map((c) => f(c).toString(16).padStart(2, '0')).join('')}`; };

function hairBack(style, c) {
    const d = shade(c, .82);
    if (style === 'long') return `<path d="M50 100C42 40 74 22 100 22s58 18 50 78l6 84c-18 12-94 12-112 0z" fill="${d}"/>`;
    if (style === 'bob') return `<path d="M50 100C42 40 74 22 100 22s58 18 50 78l2 44c-12 10-92 10-104 0z" fill="${d}"/>`;
    if (style === 'ponytail') return `<path d="M136 62c30 4 36 54 16 92 2-34-6-58-20-70z" fill="${d}"/>`;
    if (style === 'bun') return `<circle cx="100" cy="26" r="17" fill="${d}"/>`;
    return '';
}
function hairFront(style, c) {
    const d = shade(c, .8), l = shade(c, 1.25);
    const cap = `<path d="M57 100C50 50 74 30 100 30s50 20 43 70c-1-14-5-24-10-30-14 7-52 7-66 0-5 6-9 16-10 30z" fill="${c}"/>`;
    const shine = `<path d="M78 42c10-6 26-7 38-2" stroke="${l}" stroke-width="3" stroke-linecap="round" fill="none" opacity=".55"/>`;
    if (style === 'buzz') return `<path d="M60 92C56 54 76 38 100 38s44 16 40 54c-3-16-8-24-13-28-14 5-40 5-54 0-5 4-10 12-13 28z" fill="${c}" opacity=".85"/>`;
    if (style === 'slick') return `<path d="M58 98C52 50 74 30 100 30s48 20 42 68c-2-18-8-30-16-36-14-6-38-6-52 0-8 6-12 18-16 36z" fill="${c}"/><path d="M84 36c-4 8-6 16-6 24M100 33v26M116 36c4 8 6 16 6 24" stroke="${d}" stroke-width="2" stroke-linecap="round" fill="none" opacity=".6"/>${shine}`;
    if (style === 'parted') return `${cap}<path d="M104 46C86 48 66 62 62 96c8-14 24-28 44-36z" fill="${c}"/><path d="M104 46c18 2 32 16 36 50-8-16-22-30-38-36z" fill="${c}"/><path d="M104 47c-2 5-2 9 0 13" stroke="${d}" stroke-width="2" fill="none"/>${shine}`;
    if (style === 'messy') return `${cap}<path d="M60 92l6-30 10 22 6-28 10 30 8-32 8 32 10-28 6 26 8-22 8 30C142 44 58 44 60 92z" fill="${c}"/><path d="M74 40l4-12 8 9 8-12 8 11 9-11 6 12 9-7 2 14z" fill="${c}"/>`;
    if (style === 'curly') return `${[[64, 78], [70, 56], [86, 42], [104, 38], [122, 44], [134, 60], [138, 80], [80, 62], [98, 56], [116, 60], [126, 74], [72, 72]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13" fill="${c}"/>`).join('')}${[[78, 52], [106, 46], [128, 62]].map(([x, y]) => `<path d="M${x - 5} ${y}a6 6 0 0 1 10 0" stroke="${l}" stroke-width="2" fill="none" opacity=".5"/>`).join('')}`;
    if (style === 'bob') return `${cap}<path d="M60 96C58 58 142 58 140 96c-18-12-62-12-80 0z" fill="${c}"/>${shine}`;
    if (style === 'long' || style === 'ponytail' || style === 'bun') return `${cap}<path d="M100 46C84 50 66 64 60 100c10-16 26-30 44-38z" fill="${c}"/><path d="M100 46c16 4 34 18 40 54-10-16-26-30-42-38z" fill="${c}"/>${shine}`;
    return `${cap}<path d="M62 92C64 56 110 44 140 76c-16-8-30-4-42 10-8-10-22-6-36 6z" fill="${c}"/>${shine}`; // short
}
function eyes(style, col) {
    const one = (x, flip) => {
        const s = flip ? -1 : 1, lash = '#2a2228';
        if (style === 'smile') return `<path d="M${x - 8} 104q8-9 16 0" stroke="${lash}" stroke-width="3" stroke-linecap="round" fill="none"/>`;
        const ry = style === 'sharp' ? 5 : style === 'sleepy' ? 5.5 : style === 'round' ? 8 : 7, rx = style === 'round' ? 6.5 : 5.5;
        const lid = style === 'sharp' ? `M${x - 9 * s} 99q${9 * s}-5 ${19 * s}-4` : style === 'sleepy' ? `M${x - 9} 100h18` : `M${x - 9} 100q9-7 18 0`;
        const clip = style === 'sleepy' ? `<rect x="${x - 10}" y="100" width="20" height="14"/>` : style === 'sharp' ? `<rect x="${x - 10}" y="98" width="20" height="14"/>` : `<rect x="${x - 10}" y="94" width="20" height="20"/>`;
        const id = `e${x}${style}`;
        return `<clipPath id="${id}">${clip}</clipPath><g clip-path="url(#${id})"><ellipse cx="${x}" cy="104" rx="${rx + 2.5}" ry="${ry + 1}" fill="#fff"/><ellipse cx="${x}" cy="104" rx="${rx}" ry="${ry}" fill="${col}"/><ellipse cx="${x}" cy="105" rx="${rx * .5}" ry="${ry * .55}" fill="#1b1720"/><circle cx="${x - 2}" cy="101" r="1.8" fill="#fff"/></g><path d="${lid}" stroke="${lash}" stroke-width="3" stroke-linecap="round" fill="none"/>`;
    };
    return one(82, false) + one(118, true);
}
function brows(style, mouth, c) {
    const col = shade(c, .7), stern = style === 'sharp' || mouth === 'smirk';
    return stern ? `<path d="M72 89l18 3M128 89l-18 3" stroke="${col}" stroke-width="3.2" stroke-linecap="round"/>` : `<path d="M73 90q9-5 17-2M127 90q-9-5-17-2" stroke="${col}" stroke-width="3" stroke-linecap="round" fill="none"/>`;
}
function mouth(style) {
    const c = '#9a4a4a';
    if (style === 'smirk') return `<path d="M92 130q8 4 17-3" stroke="${c}" stroke-width="2.6" stroke-linecap="round" fill="none"/>`;
    if (style === 'flat') return `<path d="M93 130h14" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>`;
    if (style === 'grin') return `<path d="M90 127h20q-2 10-10 10t-10-10z" fill="#7c2f35"/><path d="M92 128h16v3H92z" fill="#fff"/>`;
    return `<path d="M91 128q9 8 18 0" stroke="${c}" stroke-width="2.6" stroke-linecap="round" fill="none"/>`;
}
function outfit(style, c, skin) {
    const d = shade(c, .78), l = shade(c, 1.2), body = `<path d="M22 240c0-46 28-64 62-72h32c34 8 62 26 62 72z" fill="${c}"/>`, gold = '#d9b25a';
    const neck = `<path d="M84 168q16 14 32 0v-6H84z" fill="${skin[0]}"/>`;
    if (style === 'hoodie') return `<path d="M58 176c4-24 20-30 42-30s38 6 42 30l-10 20H68z" fill="${d}"/>${body}<path d="M80 168q20 22 40 0l-6-4q-14 12-28 0z" fill="${d}"/>${neck}<path d="M90 186v24M110 186v24" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`;
    if (style === 'shirt') return `${body}${neck}<path d="M84 166l16 20-14 8-10-22zM116 166l-16 20 14 8 10-22z" fill="${l}"/><path d="M100 186v54" stroke="${d}" stroke-width="2"/><circle cx="100" cy="204" r="2" fill="${d}"/><circle cx="100" cy="222" r="2" fill="${d}"/>`;
    if (style === 'suit') return `${body}<path d="M82 168l18 40 18-40z" fill="#f4f2ee"/><path d="M96 180h8l3 30-7 8-7-8z" fill="#8a2d38"/><path d="M82 166l-14 12 22 40 10-12zM118 166l14 12-22 40-10-12z" fill="${d}"/>${neck}`;
    if (style === 'knit') return `${body}<path d="M80 150h40v24q-20 8-40 0z" fill="${l}"/><path d="M86 152v22M94 152v24M106 152v24M114 152v22" stroke="${d}" stroke-width="1.5" opacity=".5"/>`;
    if (style === 'jacket') return `<path d="M22 240c0-46 28-64 62-72h32c34 8 62 26 62 72z" fill="#f4f2ee"/>${neck}<path d="M22 240c0-46 28-64 62-72l8 72zM178 240c0-46-28-64-62-72l-8 72z" fill="${c}"/><path d="M84 168l-10 14 18 30M116 168l10 14-18 30" stroke="${d}" stroke-width="3" fill="none" stroke-linejoin="round"/>`;
    if (style === 'uniform') return `${body}<path d="M82 156h36v18q-18 6-36 0z" fill="${d}"/><path d="M100 174v66" stroke="${gold}" stroke-width="2"/>${[190, 208, 226].map((y) => `<circle cx="92" cy="${y}" r="3" fill="${gold}"/><circle cx="108" cy="${y}" r="3" fill="${gold}"/>`).join('')}<path d="M34 196q14-12 30-8l-4 10q-12-2-22 6zM166 196q-14-12-30-8l4 10q12-2 22 6z" fill="${gold}"/>`;
    if (style === 'noble') return `${body}${neck}<path d="M84 166l-12 16 20 58h16l20-58-12-16-16 22z" fill="${d}"/><path d="M88 172q12 8 24 0l4 14q-8 6-10 16h-12q-2-10-10-16z" fill="#fbfaf6"/><circle cx="100" cy="182" r="4" fill="#4aa3c7" stroke="${gold}" stroke-width="1.5"/><path d="M72 182l20 58M128 182l-20 58" stroke="${gold}" stroke-width="2" fill="none"/>`;
    if (style === 'armor') return `<path d="M22 240c0-46 28-64 62-72h32c34 8 62 26 62 72z" fill="#9aa3b2"/><path d="M82 160h36v16q-18 10-36 0z" fill="#7c8596"/><path d="M24 214q6-34 44-42 8 18-2 40-20-8-42 2zM176 214q-6-34-44-42-8 18 2 40 20-8 42 2z" fill="#c3cad6" stroke="#6c7484" stroke-width="2"/><path d="M100 178v62" stroke="#6c7484" stroke-width="2"/><path d="M86 196h28l-14 20z" fill="${c}"/>`;
    if (style === 'robe') return `${body}<path d="M84 166l16 46 16-46z" fill="${skin[0]}"/><path d="M84 166l16 46 16-46 8 6-24 62-24-62z" fill="${l}"/><path d="M76 172l24 62 24-62" stroke="${gold}" stroke-width="2" fill="none"/><path d="M100 214l5 7-5 7-5-7z" fill="${gold}"/>`;
    if (style === 'cloak') return `<path d="M54 180c2-26 22-36 46-36s44 10 46 36l-12 16H66z" fill="${d}"/>${body}${neck}<path d="M70 174q30 26 60 0" stroke="${d}" stroke-width="6" fill="none"/><circle cx="100" cy="188" r="6" fill="${gold}"/>`;
    if (style === 'wrap') return `${body}<path d="M84 166l22 30-10 8z" fill="${skin[0]}"/><path d="M82 164l-8 8 44 68h14zM118 164l8 8-30 34-8-10z" fill="${l}"/><path d="M118 164l-30 34" stroke="${d}" stroke-width="2"/><path d="M40 226h120v14H40z" fill="${d}" opacity=".5"/>`;
    return `${body}<path d="M82 168q18 20 36 0" stroke="${d}" stroke-width="5" fill="none"/>${neck}`; // tee
}
function extras(list, skin, hairC) {
    let front = '';
    if (list.includes('blush')) front += '<ellipse cx="74" cy="117" rx="8" ry="4.5" fill="#f58a9a" opacity=".38"/><ellipse cx="126" cy="117" rx="8" ry="4.5" fill="#f58a9a" opacity=".38"/>';
    if (list.includes('stubble')) front += `<path d="M70 124q30 34 60 0-4 18-30 22-26-4-30-22z" fill="${shade(hairC, .9)}" opacity=".22"/>`;
    if (list.includes('mole')) front += '<circle cx="127" cy="113" r="1.6" fill="#4a2f2a"/>';
    if (list.includes('scar')) front += '<path d="M124 84l6 22" stroke="#b5544f" stroke-width="2.2" stroke-linecap="round" opacity=".8"/>';
    if (list.includes('earring')) front += '<circle cx="60" cy="114" r="3" fill="#e2bd5c"/>';
    if (list.includes('glasses')) front += '<g fill="rgba(255,255,255,.18)" stroke="#2a2630" stroke-width="2.4"><rect x="68" y="94" width="27" height="20" rx="7"/><rect x="105" y="94" width="27" height="20" rx="7"/></g><path d="M95 102q5-3 10 0M68 100l-8-2M132 100l8-2" stroke="#2a2630" stroke-width="2.4" fill="none"/>';
    return front;
}

// fill in every part, so a look always draws
export function fullLook(look, seed) {
    const o = look && typeof look === 'object' ? look : {}, key = (v) => String(v ?? '').toLowerCase().replace(/[^a-z]/g, '');
    const ex = (Array.isArray(o.extras) ? o.extras : []).map(key).filter((x) => EXTRAS.includes(x));
    return {
        face: pick(key(o.face), SHAPES, seed, 'f'), skin: pick(key(o.skin), Object.keys(SKIN), seed, 's'), hair: pick(key(o.hair), HAIRS, seed, 'h'), hairColor: pick(key(o.hairColor), Object.keys(HAIR_COLOR), seed, 'hc'),
        eyes: pick(key(o.eyes), EYES, seed, 'e'), eyeColor: pick(key(o.eyeColor), Object.keys(EYE_COLOR), seed, 'ec'), mouth: pick(key(o.mouth), MOUTHS, seed, 'm'),
        outfit: pick(key(o.outfit), OUTFITS, seed, 'o'), outfitColor: pick(key(o.outfitColor), Object.keys(CLOTH), seed, 'oc'), extras: ex,
    };
}
export function face(look, seed = '', crop = false) {
    const k = fullLook(look, seed), skin = SKIN[k.skin], hc = HAIR_COLOR[k.hairColor], h = hash(seed) % 360;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${crop ? '38 30 124 124' : '0 14 200 226'}" preserveAspectRatio="${crop ? 'xMidYMid' : 'xMidYMin'} slice" aria-hidden="true">
<defs><linearGradient id="bg${h}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${h} 70% 88%)"/><stop offset="1" stop-color="hsl(${(h + 40) % 360} 65% 76%)"/></linearGradient>
<linearGradient id="ftsh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#1a0d1c" stop-opacity=".34"/></linearGradient><radialGradient id="ftgl" cx=".5" cy=".38" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><clipPath id="fthd${k.face}"><path d="${HEAD[k.face]}"/></clipPath></defs>
<rect width="200" height="240" fill="url(#bg${h})"/><rect width="200" height="240" fill="url(#ftgl)"/>
${hairBack(k.hair, hc)}
<path d="M86 132h28v40q-14 10-28 0z" fill="${skin[1]}"/><path d="M86 140q14 14 28 0v12q-14 9-28 0z" fill="#2a1420" opacity=".16"/>
${outfit(k.outfit, CLOTH[k.outfitColor], skin)}<rect y="160" width="200" height="80" fill="url(#ftsh)"/>
<ellipse cx="60" cy="104" rx="6" ry="10" fill="${skin[1]}"/><ellipse cx="140" cy="104" rx="6" ry="10" fill="${skin[1]}"/>
<path d="${HEAD[k.face]}" fill="${skin[0]}"/><g clip-path="url(#fthd${k.face})"><ellipse cx="136" cy="108" rx="20" ry="58" fill="${skin[1]}" opacity=".55"/><ellipse cx="100" cy="150" rx="34" ry="12" fill="${skin[1]}" opacity=".5"/><ellipse cx="84" cy="74" rx="20" ry="10" fill="#fff" opacity=".22"/></g>
${extras(k.extras.filter((x) => x === 'blush' || x === 'stubble'), skin, hc)}
${eyes(k.eyes, EYE_COLOR[k.eyeColor])}${brows(k.eyes, k.mouth, hc)}
<path d="M100 112q-3 6 0 8" stroke="${skin[1]}" stroke-width="2.4" stroke-linecap="round" fill="none"/>
${mouth(k.mouth)}
${hairFront(k.hair, hc)}
${extras(k.extras.filter((x) => x !== 'blush' && x !== 'stubble'), skin, hc)}
</svg>`;
}
