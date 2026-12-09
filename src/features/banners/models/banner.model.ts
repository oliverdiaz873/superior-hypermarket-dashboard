/**
 * Contrato del banner administrativo (GET /api/admin/banners → `AdminBanner`
 * del backend): `BannerData` persistido más las URLs de imagen resueltas para
 * previsualización (`imageDesktopUrl`/`imageMobileUrl`, firmadas o `/uploads/`).
 * El campo raíz `altText` es español; `translations.en.altText` es la
 * traducción inglesa opcional.
 */
export interface BannerTranslations {
  en?: {
    altText?: string;
  };
}

export interface Banner {
  id: string;
  name: string;
  imageDesktopKey: string;
  imageMobileKey?: string | null;
  altText: string;
  linkUrl?: string | null;
  position: number;
  isActive: boolean;
  startDate?: string | null;
  endDate?: string | null;
  translations?: BannerTranslations | null;
  imageDesktopUrl: string | null;
  imageMobileUrl: string | null;
}

/** Payload de creación (POST /api/admin/banners). `imageDesktopKey` es obligatorio. */
export interface CreateBannerPayload {
  name: string;
  altText: string;
  imageDesktopKey: string;
  imageMobileKey?: string;
  linkUrl?: string;
  position?: number;
  isActive?: boolean;
  startDate?: string | null;
  endDate?: string | null;
  translations?: BannerTranslations;
}

/**
 * Payload de actualización (PATCH /api/admin/banners/:id). Partial.
 * `null` limpia `imageMobileKey`, `linkUrl`, `startDate` y `translations`;
 * `endDate: null` elimina el límite de publicación.
 */
export interface UpdateBannerPayload {
  name?: string;
  altText?: string;
  imageDesktopKey?: string;
  imageMobileKey?: string | null;
  linkUrl?: string | null;
  position?: number;
  isActive?: boolean;
  startDate?: string | null;
  endDate?: string | null;
  translations?: BannerTranslations | null;
}

/** Valores del formulario de banner (fechas en formato `YYYY-MM-DD` o cadena vacía). */
export interface BannerFormValues {
  name: string;
  altText: string;
  altTextEn: string;
  linkUrl: string;
  isActive: boolean;
  startDate: string;
  endDate: string;
}
