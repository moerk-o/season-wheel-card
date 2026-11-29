import { cardStyles } from '../../src/styles';
import { DEFAULT_COLORS, SEASON_ORDER } from '../../src/types';

const text = cardStyles.cssText;

/** Value of a custom property declaration, whitespace-normalised. */
function declared(name: string): string | undefined {
  const match = new RegExp(`${name}:\\s*([^;]+);`).exec(text);
  return match?.[1]?.trim();
}

describe('cardStyles: layout', () => {
  test('host is a block element, ha-card a column flexbox, both without forced dimensions', () => {
    expect(text).toMatch(/:host\s*{\s*display: block;/);
    expect(text).toMatch(
      /\sha-card\s*{\s*display: flex;\s*flex-direction: column;\s*box-sizing: border-box;\s*overflow: hidden;\s*}/
    );
    expect(text).not.toContain('max-height');
    // The only min-height lets the svg shrink inside a card that card-mod gives a fixed height.
    expect(Array.from(text.matchAll(/min-height:\s*([^;]+);/g), (match) => match[1])).toEqual([
      '0',
    ]);
    // The only heights: auto for the svg (from the viewBox) and 100 % for an icon inside its box.
    const heights = Array.from(text.matchAll(/[^-]height:\s*([^;]+);/g), (match) => match[1]);
    expect(heights.sort()).toEqual(['100%', 'auto']);
  });

  test('the wheel svg fills the width, takes its height from the viewBox and may shrink', () => {
    const block = /svg\.wheel\s*{([^}]*)}/.exec(text)?.[1] ?? '';
    expect(block).toMatch(
      /^\s*display: block;\s*width: 100%;\s*height: auto;\s*(\/\*[^*]*\*\/\s*)?flex: 1 1 auto;\s*min-height: 0;\s*$/
    );
  });

  test('the sentence is centred with padding, its second line a smaller block', () => {
    const sentence = /\.sentence\s*{([^}]*)}/.exec(text)?.[1] ?? '';
    expect(sentence).toContain('padding: 4px 16px 12px;');
    expect(sentence).toContain('text-align: center;');
    expect(sentence).toContain('color: var(--season-wheel-sentence-color);');
    expect(sentence).toContain('font-size: var(--season-wheel-font-sentence);');
    const next = /\.sentence-next\s*{([^}]*)}/.exec(text)?.[1] ?? '';
    expect(next).toContain('display: block;');
    expect(next).toContain('margin-top: 4px;');
    expect(next).toContain('color: var(--season-wheel-sentence-next-color);');
    expect(next).toContain('font-size: var(--season-wheel-font-sentence-next);');
  });

  test('the warning gets no styling of its own', () => {
    expect(text).not.toContain('.warning');
  });

  test('contains no !important and sets no font family', () => {
    expect(text).not.toContain('!important');
    expect(text).not.toMatch(/font-family/);
  });
});

describe('cardStyles: CSS custom properties', () => {
  test.each(SEASON_ORDER)('season colour for %s defaults to DEFAULT_COLORS', (season) => {
    expect(declared(`--season-wheel-color-${season}`)).toBe(DEFAULT_COLORS[season]);
  });

  test.each([
    ['--season-wheel-opacity-current', '0.72'],
    ['--season-wheel-opacity-neighbor', '0.6'],
    [
      '--season-wheel-divider-color',
      'var(--ha-card-background, var(--card-background-color, #1d1f25))',
    ],
    ['--season-wheel-divider-width', '2'],
    ['--season-wheel-progress-color', '#fff'],
    ['--season-wheel-progress-opacity', '0.9'],
    ['--season-wheel-progress-track-color', 'rgba(20, 21, 26, 0.35)'],
    ['--season-wheel-progress-width', '5'],
    ['--season-wheel-text-color', '#fff'],
    ['--season-wheel-text-outline', 'rgba(20, 21, 26, 0.55)'],
    ['--season-wheel-text-outline-width', '3'],
    ['--season-wheel-text-outline-width-neighbor', '2'],
    ['--season-wheel-font-name', '26px'],
    ['--season-wheel-font-percent', '20px'],
    ['--season-wheel-font-date', '14px'],
    ['--season-wheel-font-until', '12px'],
    ['--season-wheel-font-neighbor-name', '14px'],
    ['--season-wheel-font-neighbor-range', '11.5px'],
    ['--season-wheel-icon-size', '32px'],
    ['--season-wheel-icon-size-neighbor', '22px'],
    ['--season-wheel-sentence-color', 'var(--primary-text-color, #e8e8ee)'],
    ['--season-wheel-sentence-next-color', 'var(--secondary-text-color, #9a9aa8)'],
    ['--season-wheel-font-sentence', '15px'],
    ['--season-wheel-font-sentence-next', '13px'],
  ])('%s defaults to %s', (name, value) => {
    expect(declared(name)).toBe(value);
  });

  test('the defaults are declared on ha-card with zero specificity so card-mod can override them', () => {
    const block = /:where\(ha-card\)\s*{([^}]*)}/.exec(text)?.[1] ?? '';
    const names = Array.from(block.matchAll(/(--season-wheel-[\w-]+):/g), (match) => match[1]);
    expect(names).toHaveLength(24);
    expect(new Set(names).size).toBe(24);
    expect(names.some((name) => name?.startsWith('--season-wheel-color-'))).toBe(false);
  });

  // The colors option sets them on ha-card with :where(ha-card); a default on ha-card itself would
  // tie with that and win by order, so the defaults are inherited from the host instead.
  test('the season colours are declared on the host, nowhere else', () => {
    const host = /:host\s*{([^}]*)}/.exec(text)?.[1] ?? '';
    const names = Array.from(host.matchAll(/(--season-wheel-[\w-]+):/g), (match) => match[1]);
    expect(names).toEqual(SEASON_ORDER.map((id) => `--season-wheel-color-${id}`));
    const all = Array.from(text.matchAll(/(--season-wheel-color-[\w-]+):/g));
    expect(all).toHaveLength(4);
  });

  test.each(['--season-wheel-opacity-done', '--season-wheel-opacity-open'])(
    'the replaced variable %s is gone',
    (name) => {
      expect(text).not.toContain(name);
    }
  );

  test('every --season-wheel-* variable that is used is also declared', () => {
    const used = new Set(Array.from(text.matchAll(/var\((--season-wheel-[\w-]+)\)/g), (m) => m[1]));
    for (const name of used) {
      expect(declared(name as string)).toBeDefined();
    }
  });
});

describe('cardStyles: wheel rules', () => {
  test.each(SEASON_ORDER)('slices of %s take their fill from the season variable', (season) => {
    expect(text).toContain(`.slice.${season} { fill: var(--season-wheel-color-${season}); }`);
  });

  test('the current and neighbour slices use their opacities, nothing is solid any more', () => {
    expect(text).toMatch(
      /\.slice\.current\s*{\s*opacity: var\(--season-wheel-opacity-current\);\s*}/
    );
    expect(text).toMatch(
      /\.slice\.previous,\s*\.slice\.next,\s*\.slice\.hidden\s*{\s*opacity: var\(--season-wheel-opacity-neighbor\);/
    );
    expect(text).not.toContain('.solid');
    expect(text).not.toContain('.slice.progress');
  });

  test('the progress track is an unfilled stroke in the track colour', () => {
    const block = /\.progress-track\s*{([^}]*)}/.exec(text)?.[1] ?? '';
    expect(block).toMatch(
      /^\s*fill: none;\s*stroke: var\(--season-wheel-progress-track-color\);\s*stroke-width: var\(--season-wheel-progress-width\);\s*$/
    );
  });

  test('the progress line is an unfilled stroke with butt caps in the progress colour', () => {
    const block = /\.progress\s*{([^}]*)}/.exec(text)?.[1] ?? '';
    expect(block).toMatch(
      /^\s*fill: none;\s*stroke: var\(--season-wheel-progress-color\);\s*stroke-opacity: var\(--season-wheel-progress-opacity\);\s*stroke-width: var\(--season-wheel-progress-width\);\s*stroke-linecap: butt;\s*$/
    );
  });

  test('the progress dot is filled with the progress colour', () => {
    const block = /\.progress-dot\s*{([^}]*)}/.exec(text)?.[1] ?? '';
    expect(block).toMatch(/^\s*fill: var\(--season-wheel-progress-color\);\s*$/);
  });

  test('neighbour text has a thinner outline painted behind the glyphs', () => {
    const block = /\.text\.neighbor text\s*{([^}]*)}/.exec(text)?.[1] ?? '';
    expect(block).toContain('stroke: var(--season-wheel-text-outline);');
    expect(block).toContain('stroke-width: var(--season-wheel-text-outline-width-neighbor);');
    expect(block).toContain('stroke-linejoin: round;');
    expect(block).toContain('paint-order: stroke;');
  });

  test('current text has the outline painted behind the glyphs', () => {
    const block = /\.text\.current text\s*{([^}]*)}/.exec(text)?.[1] ?? '';
    expect(block).toContain('stroke: var(--season-wheel-text-outline);');
    expect(block).toContain('stroke-width: var(--season-wheel-text-outline-width);');
    expect(block).toContain('stroke-linejoin: round;');
    expect(block).toContain('paint-order: stroke;');
  });

  test.each([
    ['.text.current .name', '--season-wheel-font-name', '700'],
    ['.text.current .percent', '--season-wheel-font-percent', '700'],
    ['.text.neighbor .name', '--season-wheel-font-neighbor-name', '600'],
  ])('%s uses %s with weight %s', (selector, variable, weight) => {
    const escaped = selector.replace(/\./g, '\\.');
    const block = new RegExp(`${escaped}\\s*{([^}]*)}`).exec(text)?.[1] ?? '';
    expect(block).toContain(`font-size: var(${variable});`);
    expect(block).toContain(`font-weight: ${weight};`);
  });

  test('icons are sized and coloured through ha-icon variables', () => {
    expect(text).toMatch(
      /\.icon ha-icon\s*{[^}]*--mdc-icon-size: var\(--season-wheel-icon-size\);/
    );
    expect(text).toMatch(/\.icon ha-icon\s*{[^}]*color: var\(--season-wheel-text-color\);/);
    // WebKit mispositions foreignObject content that gets its own layer, e.g. through a filter.
    expect(text).not.toMatch(/filter|drop-shadow/);
    expect(text).toMatch(
      /\.text\.neighbor \.icon ha-icon\s*{\s*--mdc-icon-size: var\(--season-wheel-icon-size-neighbor\);/
    );
  });
});
