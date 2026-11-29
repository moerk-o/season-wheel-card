import { render } from 'lit';
import { SEASON_ORDER, type SeasonId, type WheelViewModel } from '../../src/types';
import { RADIUS, wedgePath } from '../../src/wheel/geometry';
import { FADE_GRADIENT_ID, FADE_MASK_ID, renderWheel } from '../../src/wheel/render';

const NAMES: Record<SeasonId, string> = {
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
  winter: 'Winter',
};
const ICONS: Record<SeasonId, string> = {
  spring: 'mdi:flower',
  summer: 'mdi:white-balance-sunny',
  autumn: 'mdi:leaf',
  winter: 'mdi:snowflake',
};

function seasonAt(index: number): SeasonId {
  return SEASON_ORDER[(index + 4) % 4] as SeasonId;
}

/** The autumn example from the mockup (75 %), shifted to any season as current. */
function makeViewModel(
  currentId: SeasonId = 'autumn',
  overrides: Partial<WheelViewModel> = {}
): WheelViewModel {
  const index = SEASON_ORDER.indexOf(currentId);
  const previous = seasonAt(index - 1);
  const next = seasonAt(index + 1);
  return {
    current: {
      id: currentId,
      icon: ICONS[currentId],
      name: NAMES[currentId],
      percent: '75 %',
      start: '23.09.2026',
      until: 'until',
      end: '21.12.2026',
    },
    previous: {
      id: previous,
      icon: ICONS[previous],
      name: NAMES[previous],
      range: '21.06. - 23.09.',
    },
    next: { id: next, icon: ICONS[next], name: NAMES[next], range: '21.12. - 20.03.' },
    hidden: { id: seasonAt(index + 2) },
    progress: 0.75,
    label: 'It is Autumn, from 23.09.2026 to 21.12.2026.',
    showProgress: true,
    showPercent: true,
    ...overrides,
  };
}

function renderToSvg(vm: WheelViewModel): SVGSVGElement {
  const container = document.createElement('div');
  render(renderWheel(vm), container);
  const svgElement = container.querySelector('svg');
  if (!svgElement) {
    throw new Error('renderWheel produced no <svg>');
  }
  return svgElement;
}

function get(root: Element, selector: string): Element {
  const element = root.querySelector(selector);
  if (!element) {
    throw new Error(`no element matches ${selector}`);
  }
  return element;
}

function classesOf(element: Element): string[] {
  return (element.getAttribute('class') ?? '').split(/\s+/).filter(Boolean).sort();
}

function textOf(root: Element, selector: string): string | undefined {
  return root.querySelector(selector)?.textContent ?? undefined;
}

/** The mockup's pol and keil functions, copied, with the coordinates rounded to 3 decimals. */
function mockupKeil(w1: number, w2: number): string {
  const CX = 230;
  const CY = 236;
  const R = 222;
  const r3 = (v: number): number => Math.round(v * 1000) / 1000;
  const pol = (r: number, w: number): string =>
    `${r3(CX + r * Math.sin((w * Math.PI) / 180))} ${r3(CY - r * Math.cos((w * Math.PI) / 180))}`;
  return `M${CX} ${CY} L${pol(R, w1)} A${R} ${R} 0 ${w2 - w1 > 180 ? 1 : 0} 1 ${pol(R, w2)} Z`;
}

describe('renderWheel: svg frame', () => {
  test('is a single svg with the fixed viewBox, aspect ratio, role and accessible name', () => {
    const svgElement = renderToSvg(makeViewModel());
    expect(svgElement.getAttribute('class')).toBe('wheel');
    expect(svgElement.getAttribute('viewBox')).toBe('0 0 460 350');
    expect(svgElement.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
    expect(svgElement.getAttribute('role')).toBe('img');
    expect(svgElement.getAttribute('aria-label')).toBe(
      'It is Autumn, from 23.09.2026 to 21.12.2026.'
    );
    expect(svgElement.namespaceURI).toBe('http://www.w3.org/2000/svg');
  });

  test('defines the vertical fade mask: fully visible to y = 166, zero at y = 350', () => {
    const svgElement = renderToSvg(makeViewModel());
    const gradient = get(svgElement, `defs linearGradient#${FADE_GRADIENT_ID}`);
    expect(gradient.getAttribute('gradientUnits')).toBe('userSpaceOnUse');
    expect(gradient.getAttribute('y1')).toBe('0');
    expect(gradient.getAttribute('y2')).toBe('350');
    const stops = Array.from(gradient.querySelectorAll('stop')).map((stop) => [
      stop.getAttribute('offset'),
      stop.getAttribute('stop-opacity'),
    ]);
    expect(stops).toEqual([
      ['0', null],
      [String(Math.round((166 / 350) * 1000) / 1000), null],
      ['1', '0'],
    ]);
    const maskRect = get(svgElement, `defs mask#${FADE_MASK_ID} rect`);
    expect(maskRect.getAttribute('fill')).toBe(`url(#${FADE_GRADIENT_ID})`);
    expect(FADE_MASK_ID).toBe('season-wheel-fade');
    expect(FADE_GRADIENT_ID).toBe('season-wheel-fade-gradient');
  });

  test('slices and dividers sit in the masked disc group, text groups above it', () => {
    const svgElement = renderToSvg(makeViewModel());
    const disc = get(svgElement, 'g.disc');
    expect(disc.getAttribute('mask')).toBe('url(#season-wheel-fade)');
    expect(svgElement.querySelectorAll('.slice')).toHaveLength(5);
    expect(disc.querySelectorAll('.slice')).toHaveLength(5);
    expect(disc.querySelectorAll('line.divider')).toHaveLength(4);
    for (const text of Array.from(svgElement.querySelectorAll('.text'))) {
      expect(disc.contains(text)).toBe(false);
    }

    const topLevel = Array.from(svgElement.children).map((child) => child.getAttribute('class'));
    expect(topLevel).toEqual([
      null,
      'disc',
      'text neighbor previous',
      'text neighbor next',
      'text current',
    ]);
  });
});

describe('renderWheel: slices', () => {
  const cases: [SeasonId, number | undefined][] = [];
  for (const season of SEASON_ORDER) {
    for (const progress of [0, 0.5, 1, undefined]) {
      cases.push([season, progress]);
    }
  }

  test.each(cases)('%s as current with progress %p', (currentId, progress) => {
    const vm = makeViewModel(currentId, { progress });
    const disc = get(renderToSvg(vm), 'g.disc');
    const index = SEASON_ORDER.indexOf(currentId);

    const previous = get(disc, 'path.slice.previous');
    const next = get(disc, 'path.slice.next');
    const hidden = get(disc, 'path.slice.hidden');
    const base = get(disc, 'path.slice.current');
    expect(classesOf(previous)).toEqual(['previous', seasonAt(index - 1), 'slice'].sort());
    expect(classesOf(next)).toEqual(['next', seasonAt(index + 1), 'slice'].sort());
    expect(classesOf(hidden)).toEqual(['hidden', seasonAt(index + 2), 'slice'].sort());
    const baseClasses = ['current', currentId, 'slice'];
    if (progress === undefined) {
      baseClasses.push('solid');
    }
    expect(classesOf(base)).toEqual(baseClasses.sort());

    expect(previous.getAttribute('d')).toBe(wedgePath(-144, -72));
    expect(next.getAttribute('d')).toBe(wedgePath(72, 144));
    expect(hidden.getAttribute('d')).toBe(wedgePath(144, 216));
    expect(base.getAttribute('d')).toBe(wedgePath(-72, 72));

    const progressWedge = disc.querySelector('path.slice.progress');
    if (progress === undefined || progress === 0) {
      expect(progressWedge).toBeNull();
    } else {
      expect(progressWedge).not.toBeNull();
      expect(classesOf(progressWedge as Element)).toEqual(['progress', currentId, 'slice'].sort());
      expect(progressWedge?.getAttribute('d')).toBe(wedgePath(-72, -72 + 144 * progress));
    }
  });

  test('draws in mockup order: previous, next, hidden, current base, progress, then dividers', () => {
    const disc = get(renderToSvg(makeViewModel()), 'g.disc');
    const order = Array.from(disc.children).map((child) =>
      child.tagName === 'line' ? 'divider' : (child.getAttribute('class') ?? '')
    );
    expect(order).toEqual([
      'slice previous summer',
      'slice next winter',
      'slice hidden spring',
      'slice current autumn',
      'slice progress autumn',
      'divider',
      'divider',
      'divider',
      'divider',
    ]);
  });

  test('autumn at 75 % matches the mockup keil function', () => {
    const disc = get(renderToSvg(makeViewModel('autumn', { progress: 0.75 })), 'g.disc');
    expect(get(disc, '.slice.progress').getAttribute('d')).toBe(mockupKeil(-72, -72 + 144 * 0.75));
    expect(get(disc, '.slice.current').getAttribute('d')).toBe(mockupKeil(-72, 72));
    expect(get(disc, '.slice.previous').getAttribute('d')).toBe(mockupKeil(-144, -72));
    expect(get(disc, '.slice.next').getAttribute('d')).toBe(mockupKeil(72, 144));
    expect(get(disc, '.slice.hidden').getAttribute('d')).toBe(mockupKeil(144, 216));
  });

  test('showProgress false: no progress wedge and the base wedge is solid', () => {
    const disc = get(renderToSvg(makeViewModel('winter', { showProgress: false })), 'g.disc');
    expect(disc.querySelector('.slice.progress')).toBeNull();
    expect(classesOf(get(disc, '.slice.current'))).toContain('solid');
  });

  test('progress at the 0.005 threshold draws no wedge, just above it does', () => {
    const atThreshold = get(renderToSvg(makeViewModel('spring', { progress: 0.005 })), 'g.disc');
    expect(atThreshold.querySelector('.slice.progress')).toBeNull();
    expect(classesOf(get(atThreshold, '.slice.current'))).not.toContain('solid');

    const above = get(renderToSvg(makeViewModel('spring', { progress: 0.006 })), 'g.disc');
    expect(get(above, '.slice.progress').getAttribute('d')).toBe(wedgePath(-72, -72 + 144 * 0.006));
  });

  test('progress outside 0..1 is clamped to the current field', () => {
    const over = get(renderToSvg(makeViewModel('summer', { progress: 1.4 })), 'g.disc');
    expect(get(over, '.slice.progress').getAttribute('d')).toBe(wedgePath(-72, 72));

    const under = get(renderToSvg(makeViewModel('summer', { progress: -0.2 })), 'g.disc');
    expect(under.querySelector('.slice.progress')).toBeNull();
  });

  test('dividers run from the center to the rim at -144, -72, 72 and 144 degrees', () => {
    const dividers = Array.from(renderToSvg(makeViewModel()).querySelectorAll('line.divider'));
    const ends = dividers.map((line) => [
      line.getAttribute('x1'),
      line.getAttribute('y1'),
      Number(line.getAttribute('x2')),
      Number(line.getAttribute('y2')),
    ]);
    const expected = [-144, -72, 72, 144].map((angle) => {
      const rad = (angle * Math.PI) / 180;
      return [
        '230',
        '236',
        Math.round((230 + RADIUS * Math.sin(rad)) * 1000) / 1000,
        Math.round((236 - RADIUS * Math.cos(rad)) * 1000) / 1000,
      ];
    });
    expect(ends).toEqual(expected);
  });
});

describe('renderWheel: current season text', () => {
  test('shows icon, name, percent, start, until and end centred at x = 230', () => {
    const group = get(renderToSvg(makeViewModel()), 'g.text.current');
    const lines = Array.from(group.querySelectorAll('text')).map((text) => [
      text.getAttribute('class'),
      text.getAttribute('x'),
      text.getAttribute('y'),
      text.getAttribute('text-anchor'),
      text.textContent,
    ]);
    expect(lines).toEqual([
      ['name', '230', '104', 'middle', 'Autumn'],
      ['percent', '230', '130', 'middle', '75 %'],
      ['start', '230', '156', 'middle', '23.09.2026'],
      ['until', '230', '172', 'middle', 'until'],
      ['end', '230', '189', 'middle', '21.12.2026'],
    ]);

    const icon = get(group, 'foreignObject.icon');
    expect(group.firstElementChild).toBe(icon);
    expect([
      icon.getAttribute('x'),
      icon.getAttribute('y'),
      icon.getAttribute('width'),
      icon.getAttribute('height'),
    ]).toEqual(['214', '40', '32', '32']);
    const haIcon = get(icon, 'ha-icon');
    expect(haIcon.getAttribute('icon')).toBe('mdi:leaf');
    expect(haIcon.namespaceURI).toBe('http://www.w3.org/1999/xhtml');
  });

  test('omits the percent when showPercent is false', () => {
    const group = get(
      renderToSvg(makeViewModel('autumn', { showPercent: false })),
      '.text.current'
    );
    expect(group.querySelector('.percent')).toBeNull();
    expect(textOf(group, '.name')).toBe('Autumn');
    expect(textOf(group, '.start')).toBe('23.09.2026');
  });

  test('omits the percent when the view model has none, even with showPercent', () => {
    const vm = makeViewModel();
    delete vm.current.percent;
    const group = get(renderToSvg(vm), '.text.current');
    expect(group.querySelector('.percent')).toBeNull();
  });

  test.each([
    ['start', { start: undefined }],
    ['end', { end: undefined }],
    ['both', { start: undefined, end: undefined }],
  ])('omits start, until and end when %s is missing', (_label, missing) => {
    const vm = makeViewModel();
    vm.current = { ...vm.current, ...missing };
    const group = get(renderToSvg(vm), '.text.current');
    expect(group.querySelector('.start')).toBeNull();
    expect(group.querySelector('.until')).toBeNull();
    expect(group.querySelector('.end')).toBeNull();
    expect(textOf(group, '.name')).toBe('Autumn');
    expect(textOf(group, '.percent')).toBe('75 %');
  });

  test.each(SEASON_ORDER)('%s as current shows its own icon and name', (season) => {
    const group = get(renderToSvg(makeViewModel(season)), '.text.current');
    expect(get(group, 'ha-icon').getAttribute('icon')).toBe(ICONS[season]);
    expect(textOf(group, '.name')).toBe(NAMES[season]);
  });
});

describe('renderWheel: neighbour text', () => {
  test.each([
    ['previous', -103, 'Summer', 'mdi:white-balance-sunny', '21.06. - 23.09.'],
    ['next', 103, 'Winter', 'mdi:snowflake', '21.12. - 20.03.'],
  ])('%s sits at 62 %% of the radius at %i degrees', (position, angle, name, icon, range) => {
    const group = get(renderToSvg(makeViewModel()), `g.text.neighbor.${position}`);
    const rad = (angle * Math.PI) / 180;
    const x = 230 + RADIUS * 0.62 * Math.sin(rad);
    const y = 236 - RADIUS * 0.62 * Math.cos(rad);
    const r3 = (value: number): string => String(Math.round(value * 1000) / 1000);

    const nameText = get(group, 'text.name');
    expect(nameText.textContent).toBe(name);
    expect([nameText.getAttribute('x'), nameText.getAttribute('y')]).toEqual([r3(x), r3(y + 2)]);
    expect(nameText.getAttribute('text-anchor')).toBe('middle');

    const rangeText = get(group, 'text.range');
    expect(rangeText.textContent).toBe(range);
    expect([rangeText.getAttribute('x'), rangeText.getAttribute('y')]).toEqual([r3(x), r3(y + 19)]);

    const iconBox = get(group, 'foreignObject.icon');
    expect([
      iconBox.getAttribute('x'),
      iconBox.getAttribute('y'),
      iconBox.getAttribute('width'),
      iconBox.getAttribute('height'),
    ]).toEqual([r3(x - 11), r3(y - 39), '22', '22']);
    expect(get(iconBox, 'ha-icon').getAttribute('icon')).toBe(icon);
  });

  test('omits the range line when the neighbour has no range', () => {
    const vm = makeViewModel();
    delete vm.previous.range;
    const svgElement = renderToSvg(vm);
    expect(get(svgElement, '.text.previous').querySelector('.range')).toBeNull();
    expect(textOf(svgElement, '.text.previous .name')).toBe('Summer');
    expect(textOf(svgElement, '.text.next .range')).toBe('21.12. - 20.03.');
  });

  test('the hidden season has no text', () => {
    const svgElement = renderToSvg(makeViewModel());
    expect(svgElement.querySelectorAll('.text')).toHaveLength(3);
    expect(svgElement.textContent).not.toContain('Spring');
  });
});

describe('renderWheel: card-mod rules (konzept.md appendix D)', () => {
  const PRESENTATION_ATTRIBUTES = [
    'style',
    'fill',
    'fill-opacity',
    'opacity',
    'stroke',
    'stroke-width',
    'stroke-opacity',
    'font-size',
    'font-weight',
    'font-family',
    'color',
  ];

  const variants: [string, WheelViewModel][] = [
    ['full', makeViewModel()],
    ['no progress', makeViewModel('spring', { progress: undefined, showPercent: false })],
  ];

  test.each(variants)('%s: no element carries a style attribute', (_label, vm) => {
    const svgElement = renderToSvg(vm);
    const all = [svgElement, ...Array.from(svgElement.querySelectorAll('*'))];
    expect(all.filter((element) => element.hasAttribute('style'))).toEqual([]);
  });

  test.each(variants)(
    '%s: drawn elements carry no presentation attributes outside <defs>',
    (_label, vm) => {
      const svgElement = renderToSvg(vm);
      const drawn = Array.from(svgElement.querySelectorAll('*')).filter(
        (element) => element.closest('defs') === null
      );
      const offenders = drawn.flatMap((element) =>
        PRESENTATION_ATTRIBUTES.filter((name) => element.hasAttribute(name)).map(
          (name) => `${element.tagName}[${name}]`
        )
      );
      expect(offenders).toEqual([]);
    }
  );

  test('every drawn part carries its documented class', () => {
    const svgElement = renderToSvg(makeViewModel());
    for (const selector of [
      '.slice.current',
      '.slice.progress',
      '.slice.previous',
      '.slice.next',
      '.slice.hidden',
      '.divider',
      '.icon',
      '.name',
      '.percent',
      '.start',
      '.until',
      '.end',
      '.range',
    ]) {
      expect(svgElement.querySelector(selector)).not.toBeNull();
    }
  });
});
