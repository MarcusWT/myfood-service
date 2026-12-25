/// <reference types="node" />
import { readFileSync } from 'node:fs';

// Vitest runs from the package root; CSS imports are stubbed out (`css: false`).
const read = (path: string) => readFileSync(path, 'utf8');
const css = read('src/index.css');

type Rgb = number[];

function tokens(selector: string): Record<string, Rgb> {
  const start = css.indexOf(`\n${selector} {`);
  const block = css.slice(start, css.indexOf('\n}\n', start));
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+): oklch\(([\d.]+) ([\d.]+) ([\d.]+)\);/g)].map((m) => [
      m[1],
      toRgb(Number(m[2]), Number(m[3]), Number(m[4])),
    ]),
  );
}

function toRgb(L: number, C: number, H: number): Rgb {
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((x) => {
    const v = Math.min(1, Math.max(0, x));
    return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
  });
}

const luminance = (c: Rgb) => {
  const [r, g, b] = c.map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

const contrast = (a: Rgb, b: Rgb) => {
  const [lo, hi] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (hi! + 0.05) / (lo! + 0.05);
};

const TEXT: [string, string[]][] = [
  ['foreground', ['background', 'card', 'popover', 'muted', 'accent']],
  ['muted-foreground', ['background', 'card', 'popover', 'muted', 'accent']],
  ['primary', ['background', 'card', 'muted']],
  ['destructive', ['background', 'card']],
  ['primary-foreground', ['primary', 'primary-hover']],
  ['secondary-foreground', ['secondary']],
  ['accent-foreground', ['accent']],
  ['warning-foreground', ['warning']],
  ['danger-foreground', ['danger']],
  ['success-foreground', ['success']],
  ['info-foreground', ['info']],
];

const NON_TEXT: [string, string[]][] = [
  ['input', ['background', 'card']],
  ['ring', ['background', 'card']],
  ['success-solid', ['card', 'track']],
  ['warning-solid', ['card', 'track']],
  ['danger-solid', ['card', 'track']],
];

describe.each([':root', '.dark'])('%s colour tokens', (selector) => {
  const t = tokens(selector);
  const failures = (pairs: [string, string[]][], minimum: number) =>
    pairs.flatMap(([fg, backgrounds]) =>
      backgrounds
        .map((bg) => ({ pair: `${fg} on ${bg}`, ratio: contrast(t[fg]!, t[bg]!) }))
        .filter(({ ratio }) => !(ratio >= minimum)),
    );

  it('keeps text at 4.5:1', () => {
    expect(failures(TEXT, 4.5)).toEqual([]);
  });

  it('keeps controls and indicators at 3:1', () => {
    expect(failures(NON_TEXT, 3)).toEqual([]);
  });

  it('matches the browser theme colour to the page background', () => {
    const hex = `#${t
      .background!.map((x) =>
        Math.round(x * 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')}`;
    expect(read('src/shell/theme.ts')).toContain(hex);
    expect(read('public/theme-init.js')).toContain(hex);
  });
});
