import type { Banner } from '../models/banner.model';
import {
  BANNER_PUBLISH_BADGE,
  formatBannerDateRange,
  getBannerPublishState,
  isBannerPublishedNow,
  toDateInputValue,
} from './banner.constants';

function makeBanner(overrides: Partial<Banner> = {}): Banner {
  return {
    id: 'b1',
    name: 'Banner',
    imageDesktopKey: 'k',
    altText: 'Alt',
    position: 0,
    isActive: true,
    imageDesktopUrl: null,
    imageMobileUrl: null,
    ...overrides,
  };
}

describe('banner.constants — estado de publicación', () => {
  const now = new Date('2026-06-15T12:00:00Z');
  const past = '2026-06-01T00:00:00.000Z';
  const future = '2026-07-01T00:00:00.000Z';

  it('isActive=false gana a cualquier fecha → inactive', () => {
    expect(getBannerPublishState(makeBanner({ isActive: false, startDate: future }), now)).toBe(
      'inactive',
    );
  });

  it('startDate futura → scheduled', () => {
    expect(getBannerPublishState(makeBanner({ startDate: future }), now)).toBe('scheduled');
  });

  it('endDate pasada → expired', () => {
    expect(getBannerPublishState(makeBanner({ endDate: past }), now)).toBe('expired');
  });

  it('dentro de la ventana → active', () => {
    expect(getBannerPublishState(makeBanner({ startDate: past, endDate: future }), now)).toBe(
      'active',
    );
    expect(getBannerPublishState(makeBanner({ startDate: past }), now)).toBe('active');
    expect(getBannerPublishState(makeBanner({ endDate: future }), now)).toBe('active');
  });

  it('expirado gana a programado solo si isActive (precedencia: inactive > scheduled > expired)', () => {
    // startDate futura + endDate pasada es un rango inválido en backend; aun así
    // la precedencia declarada evalúa scheduled antes que expired.
    expect(getBannerPublishState(makeBanner({ startDate: future, endDate: past }), now)).toBe(
      'scheduled',
    );
  });

  it('isBannerPublishedNow solo es true en estado active', () => {
    expect(isBannerPublishedNow(makeBanner(), now)).toBe(true);
    expect(isBannerPublishedNow(makeBanner({ isActive: false }), now)).toBe(false);
    expect(isBannerPublishedNow(makeBanner({ startDate: future }), now)).toBe(false);
    expect(isBannerPublishedNow(makeBanner({ endDate: past }), now)).toBe(false);
  });

  it('BANNER_PUBLISH_BADGE cubre los cuatro estados con tonos válidos', () => {
    for (const state of ['active', 'inactive', 'scheduled', 'expired'] as const) {
      expect(BANNER_PUBLISH_BADGE[state].label).toBeTruthy();
      expect(['ok', 'low', 'out', 'info']).toContain(BANNER_PUBLISH_BADGE[state].tone);
    }
  });
});

describe('banner.constants — fechas', () => {
  it('toDateInputValue devuelve YYYY-MM-DD en UTC sin desplazamiento', () => {
    expect(toDateInputValue('2026-01-15T00:00:00.000Z')).toBe('2026-01-15');
    expect(toDateInputValue(null)).toBe('');
    expect(toDateInputValue(undefined)).toBe('');
    expect(toDateInputValue('no-date')).toBe('');
  });

  it('formatBannerDateRange muestra sin inicio / sin fin', () => {
    expect(formatBannerDateRange(null, null)).toBe('sin inicio → sin fin');
    expect(formatBannerDateRange('2026-01-15T00:00:00.000Z', null)).toContain('15/01/2026');
    expect(formatBannerDateRange('2026-01-15T00:00:00.000Z', null)).toContain('sin fin');
    expect(formatBannerDateRange(null, '2026-02-20T00:00:00.000Z')).toContain('sin inicio');
  });
});
