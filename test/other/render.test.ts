import { render } from 'lit';
import { SEASON_ORDER, type SeasonId, type WheelViewModel } from '../../src/types';
import { RADIUS, arcPath, polar, wedgePath } from '../../src/wheel/geometry';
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

  test('slices, progress line and dividers sit in the masked disc group, text groups above it', () => {
    const svgElement = renderToSvg(makeViewModel());
    const disc = get(svgElement, 'g.disc');
    expect(disc.getAttribute('mask')).toBe('url(#season-wheel-fade)');
    expect(svgElement.querySelectorAll('.slice')).toHaveLength(4);
    expect(disc.querySelectorAll('.slice')).toHaveLength(4);
    expect(disc.querySelectorAll('line.divider')).toHaveLength(4);
    expect(disc.querySelectorAll('.progress-track, .progress, .progress-dot')).toHaveLength(3);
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

/** Radius of the progress line: the centre of the mockup's 214..219 rim band (variant F). */
const PROGRESS_RADIUS = 216.5;

const r3 = (value: number): number => Math.round(value * 1000) / 1000;

describe('renderWheel: slices', () => {
  test.each(SEASON_ORDER)(
    '%s as current: neighbour slices and the full current field',
    (currentId) => {
      const disc = get(renderToSvg(makeViewModel(currentId)), 'g.disc');
      const index = SEASON_ORDER.indexOf(currentId);

      const previous = get(disc, 'path.slice.previous');
      const next = get(disc, 'path.slice.next');
      const hidden = get(disc, 'path.slice.hidden');
      const current = get(disc, 'path.slice.current');
      expect(classesOf(previous)).toEqual(['previous', seasonAt(index - 1), 'slice'].sort());
      expect(classesOf(next)).toEqual(['next', seasonAt(index + 1), 'slice'].sort());
      expect(classesOf(hidden)).toEqual(['hidden', seasonAt(index + 2), 'slice'].sort());
      expect(classesOf(current)).toEqual(['current', currentId, 'slice'].sort());

      expect(previous.getAttribute('d')).toBe(wedgePath(-144, -72));
      expect(next.getAttribute('d')).toBe(wedgePath(72, 144));
      expect(hidden.getAttribute('d')).toBe(wedgePath(144, 216));
      expect(current.getAttribute('d')).toBe(wedgePath(-72, 72));
    }
  );

  // The mockup draws the dividers last; here they come before the progress line, so that the
  // divider at +72 degrees does not cut through the dot at 100 %.
  test('draws neighbours, current, dividers, then track, line and dot on top', () => {
    const disc = get(renderToSvg(makeViewModel()), 'g.disc');
    const order = Array.from(disc.children).map((child) =>
      child.tagName === 'line' ? 'divider' : `${child.tagName} ${child.getAttribute('class') ?? ''}`
    );
    expect(order).toEqual([
      'path slice previous summer',
      'path slice next winter',
      'path slice hidden spring',
      'path slice current autumn',
      'divider',
      'divider',
      'divider',
      'divider',
      'path progress-track',
      'path progress',
      'circle progress-dot',
    ]);
  });

  test('autumn at 75 % matches the mockup keil function', () => {
    const disc = get(renderToSvg(makeViewModel('autumn', { progress: 0.75 })), 'g.disc');
    expect(get(disc, '.slice.current').getAttribute('d')).toBe(mockupKeil(-72, 72));
    expect(get(disc, '.slice.previous').getAttribute('d')).toBe(mockupKeil(-144, -72));
    expect(get(disc, '.slice.next').getAttribute('d')).toBe(mockupKeil(72, 144));
    expect(get(disc, '.slice.hidden').getAttribute('d')).toBe(mockupKeil(144, 216));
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

describe('renderWheel: progress line on the rim', () => {
  type Expectation = 'none' | 'track' | 'line';
  const cases: [SeasonId, number | undefined, boolean, Expectation][] = [];
  for (const season of SEASON_ORDER) {
    cases.push([season, 0, true, 'track']);
    cases.push([season, 0.003, true, 'track']);
    cases.push([season, 0.5, true, 'line']);
    cases.push([season, 1, true, 'line']);
    cases.push([season, undefined, true, 'none']);
    cases.push([season, 0.5, false, 'none']);
  }

  test.each(cases)(
    '%s with progress %p and showProgress %p draws %s',
    (currentId, progress, showProgress, expected) => {
      const disc = get(renderToSvg(makeViewModel(currentId, { progress, showProgress })), 'g.disc');
      const track = disc.querySelector('.progress-track');
      const progressLine = disc.querySelector('.progress');
      const dot = disc.querySelector('.progress-dot');

      // The current field looks the same with and without progress.
      const current = get(disc, 'path.slice.current');
      expect(classesOf(current)).toEqual(['current', currentId, 'slice'].sort());
      expect(current.getAttribute('d')).toBe(wedgePath(-72, 72));
      expect(disc.querySelectorAll('.slice')).toHaveLength(4);

      if (expected === 'none') {
        expect([track, progressLine, dot]).toEqual([null, null, null]);
        return;
      }
      expect(track?.tagName).toBe('path');
      expect(classesOf(track as Element)).toEqual(['progress-track']);
      expect(track?.getAttribute('d')).toBe(arcPath(-72, 72, PROGRESS_RADIUS));
      if (expected === 'track') {
        expect([progressLine, dot]).toEqual([null, null]);
        return;
      }
      const angle = -72 + 144 * (progress as number);
      expect(progressLine?.tagName).toBe('path');
      expect(classesOf(progressLine as Element)).toEqual(['progress']);
      expect(progressLine?.getAttribute('d')).toBe(arcPath(-72, angle, PROGRESS_RADIUS));
      const center = polar(PROGRESS_RADIUS, angle);
      expect(dot?.tagName).toBe('circle');
      expect(classesOf(dot as Element)).toEqual(['progress-dot']);
      expect([dot?.getAttribute('cx'), dot?.getAttribute('cy'), dot?.getAttribute('r')]).toEqual([
        String(r3(center.x)),
        String(r3(center.y)),
        '5',
      ]);
    }
  );

  test('the line and dot of autumn at 75 % sit where the mockup draws them', () => {
    const disc = get(renderToSvg(makeViewModel('autumn', { progress: 0.75 })), 'g.disc');
    // -72 + 144 * 0.75 = 36 degrees on the radius 216.5 circle around (230, 236).
    expect(get(disc, '.progress').getAttribute('d')).toBe(
      'M24.096 169.098 A216.5 216.5 0 0 1 357.256 60.848'
    );
    const dot = get(disc, '.progress-dot');
    expect([dot.getAttribute('cx'), dot.getAttribute('cy')]).toEqual(['357.256', '60.848']);
  });

  test('progress at the 0.005 threshold draws only the track, just above it the line too', () => {
    const atThreshold = get(renderToSvg(makeViewModel('spring', { progress: 0.005 })), 'g.disc');
    expect(atThreshold.querySelector('.progress-track')).not.toBeNull();
    expect(atThreshold.querySelector('.progress')).toBeNull();
    expect(atThreshold.querySelector('.progress-dot')).toBeNull();

    const above = get(renderToSvg(makeViewModel('spring', { progress: 0.006 })), 'g.disc');
    expect(get(above, '.progress').getAttribute('d')).toBe(
      arcPath(-72, -72 + 144 * 0.006, PROGRESS_RADIUS)
    );
    expect(above.querySelector('.progress-dot')).not.toBeNull();
  });

  test('progress outside 0..1 is clamped to the current field', () => {
    const over = get(renderToSvg(makeViewModel('summer', { progress: 1.4 })), 'g.disc');
    expect(get(over, '.progress').getAttribute('d')).toBe(arcPath(-72, 72, PROGRESS_RADIUS));
    const overDot = get(over, '.progress-dot');
    expect(overDot.getAttribute('cx')).toBe(String(r3(polar(PROGRESS_RADIUS, 72).x)));

    const under = get(renderToSvg(makeViewModel('summer', { progress: -0.2 })), 'g.disc');
    expect(under.querySelector('.progress-track')).not.toBeNull();
    expect(under.querySelector('.progress')).toBeNull();
    expect(under.querySelector('.progress-dot')).toBeNull();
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
    'stroke-linecap',
    'stroke-dasharray',
    'font-size',
    'font-weight',
    'font-family',
    'color',
  ];

  const variants: [string, WheelViewModel][] = [
    ['full', makeViewModel()],
    ['no progress', makeViewModel('spring', { progress: undefined, showPercent: false })],
    ['progress 0', makeViewModel('winter', { progress: 0 })],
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

  // r is geometry (appendix D, rule 6), like cx and cy; the dot's look comes from CSS only.
  test('the progress dot carries only its class and geometry, r included', () => {
    const dot = get(renderToSvg(makeViewModel()), 'circle.progress-dot');
    expect(dot.getAttributeNames().sort()).toEqual(['class', 'cx', 'cy', 'r']);
  });

  test('every drawn part carries its documented class', () => {
    const svgElement = renderToSvg(makeViewModel());
    for (const selector of [
      '.slice.current',
      '.progress-track',
      '.progress',
      '.progress-dot',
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
