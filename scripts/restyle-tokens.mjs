// Maps legacy Tailwind slate/indigo utilities to the Warm Editorial tokens
// defined in app/globals.css. Styling only; never touches logic.
// Usage: node scripts/restyle-tokens.mjs <file> [<file> ...]   (add --dry to preview)
import fs from 'node:fs';

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const files = args.filter((a) => !a.startsWith('--'));

const SLATE = {
  text: { 50: 'paper', 100: 'line', 200: 'line-input', 300: 'ink-muted', 400: 'ink-muted', 500: 'ink-3', 600: 'ink-3', 700: 'ink-2', 800: 'ink', 900: 'ink', 950: 'ink' },
  line: { 50: 'line', 100: 'line', 200: 'line', 300: 'line-input', 400: 'line-input', 500: 'ink-muted', 600: 'ink-3', 700: 'ink-2', 800: 'ink', 900: 'ink', 950: 'ink' },
  bg: { 50: 'surface-muted', 100: 'surface-muted', 200: 'line', 300: 'line-input', 400: 'ink-muted', 500: 'ink-3', 600: 'ink-3', 700: 'ink-2', 800: 'ink', 900: 'forest', 950: 'ink' },
};
const INDIGO = {
  text: { 50: 'forest', 100: 'forest', 200: 'forest', 300: 'forest', 400: 'forest', 500: 'forest', 600: 'forest', 700: 'forest', 800: 'forest', 900: 'forest', 950: 'forest' },
  line: { 50: 'forest/10', 100: 'forest/20', 200: 'forest/20', 300: 'forest/30', 400: 'accent', 500: 'accent', 600: 'accent', 700: 'accent-hover', 800: 'forest', 900: 'forest', 950: 'forest' },
  bg: { 50: 'forest/10', 100: 'forest/10', 200: 'forest/20', 300: 'forest/30', 400: 'accent', 500: 'accent', 600: 'accent', 700: 'accent-hover', 800: 'forest', 900: 'forest', 950: 'forest' },
};
const GROUP = { text: 'text', bg: 'bg', border: 'line', divide: 'line', ring: 'line', outline: 'line', fill: 'bg', stroke: 'line', decoration: 'line' };

const re = /\b(text|bg|border|divide|ring|outline|fill|stroke|decoration)-(slate|indigo)-(50|100|200|300|400|500|600|700|800|900|950)(\/\d+)?(?![\w-])/g;

function convert(src) {
  src = src.replace(/placeholder:text-slate-(?:300|400|500)/g, 'placeholder:text-placeholder');
  return src.replace(re, (m, util, color, shade, op) => {
    const table = (color === 'slate' ? SLATE : INDIGO)[GROUP[util]];
    let token = table[shade];
    if (!token) return m;
    if (op) token = (color === 'slate' && util === 'bg' && shade === '900' ? 'ink' : token.split('/')[0]) + op; // keep the original opacity
    return `${util}-${token}`;
  });
}

for (const f of files) {
  const before = fs.readFileSync(f, 'utf8');
  const after = convert(before);
  const n = (before.match(re) || []).length;
  console.log(`${f}: ${n} utilities ${before === after ? 'unchanged' : 'converted'}`);
  if (!dry && before !== after) fs.writeFileSync(f, after);
}
