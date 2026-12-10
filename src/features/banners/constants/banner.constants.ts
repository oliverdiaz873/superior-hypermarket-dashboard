import { formatDate } from '@core/utils/date.util';

import type { Banner } from '../models/banner.model';

export const BANNER_STATUS_FILTERS = ['all', 'active', 'inactive', 'scheduled'] as const;

export type BannerStatusFilter = (typeof BANNER_STATUS_FILTERS)[number];

export const BANNER_STATUS_OPTIONS = [
  { value: 'active', label: 'Activos' },
  { value: 'inactive', label: 'Inactivos' },
  { value: 'scheduled', label: 'Programados' },
] as const;

/**
 * Estado de publicación efectivo del banner. Precedencia:
 * 1. `isActive === false` → inactivo.
 * 2. `startDate` futura → programado.
 * 3. `endDate` pasada → expirado.
 * 4. Resto → activo (publicado ahora).
 */
export type BannerPublishState = 'inactive' | 'scheduled' | 'expired' | 'active';

export const getBannerPublishState = (
  banner: Banner,
  now: Date = new Date(),
): BannerPublishState => {
  if (!banner.isActive) return 'inactive';
  if (banner.startDate && new Date(banner.startDate).getTime() > now.getTime()) {
    return 'scheduled';
  }
  if (banner.endDate && new Date(banner.endDate).getTime() < now.getTime()) {
    return 'expired';
  }
  return 'active';
};

/** `isActive` no equivale a "publicado ahora": también exige ventana vigente. */
export const isBannerPublishedNow = (banner: Banner, now: Date = new Date()): boolean =>
  getBannerPublishState(banner, now) === 'active';

export const BANNER_PUBLISH_BADGE: Record<
  BannerPublishState,
  { label: string; tone: 'ok' | 'low' | 'out' | 'info' }
> = {
  active: { label: 'Activo', tone: 'ok' },
  inactive: { label: 'Inactivo', tone: 'low' },
  scheduled: { label: 'Programado', tone: 'info' },
  expired: { label: 'Expirado', tone: 'out' },
};

/** ISO → `YYYY-MM-DD` para `<input type="date">` (UTC, sin desplazamiento de día). */
export const toDateInputValue = (value?: string | null): string => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
};

const formatBannerDate = (value: string): string =>
  formatDate(value, 'es-DO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  });

export const formatBannerDateRange = (start?: string | null, end?: string | null): string => {
  const startLabel = start ? formatBannerDate(start) : 'sin inicio';
  const endLabel = end ? formatBannerDate(end) : 'sin fin';
  return `${startLabel} → ${endLabel}`;
};
