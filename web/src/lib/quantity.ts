const SYMBOLS: Record<string, string> = {
  GRAMS: 'g',
  KILOGRAMS: 'kg',
  MILLILITRES: 'ml',
  LITRES: 'L',
};

const NOUNS: Record<string, string> = {
  SLICES: 'slice',
  PORTIONS: 'portion',
  UNITS: 'unit',
};

// An allowlist: deriving nouns from arbitrary names gives "2 milks".
const COUNTABLE: [string, string][] = [
  ['egg', 'eggs'],
  ['apple', 'apples'],
  ['banana', 'bananas'],
  ['orange', 'oranges'],
  ['lemon', 'lemons'],
  ['lime', 'limes'],
  ['onion', 'onions'],
  ['potato', 'potatoes'],
  ['tomato', 'tomatoes'],
  ['carrot', 'carrots'],
  ['avocado', 'avocados'],
  ['pear', 'pears'],
  ['peach', 'peaches'],
  ['kiwi', 'kiwis'],
  ['mango', 'mangoes'],
];

const numberFmt = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 3 });

function countableNoun(name: string): [string, string] | undefined {
  const last = name
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/[^\p{L}]+$/u, '')
    .split(/\s+/)
    .pop();
  return COUNTABLE.find((pair) => pair.includes(last ?? ''));
}

export function formatQuantity(quantity: number, unit?: string, name?: string): string {
  const n = numberFmt.format(quantity);
  if (!unit) return n;
  const symbol = SYMBOLS[unit];
  if (symbol) return `${n} ${symbol}`;
  const noun = NOUNS[unit];
  if (!noun) return `${n} ${unit.toLowerCase()}`;
  const [one, many] = (unit === 'UNITS' && name ? countableNoun(name) : undefined) ?? [
    noun,
    `${noun}s`,
  ];
  return `${n} ${n === '1' ? one : many}`;
}
