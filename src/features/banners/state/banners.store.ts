import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';

import { NOTIFICATION_TYPE } from '@core/enums/notification-type';
import { NotificationsStore } from '@core/state/notifications/notifications.store';

import { BannersService } from '../services/banners.service';
import type {
  Banner,
  BannerFormValues,
  BannerTranslations,
  CreateBannerPayload,
  UpdateBannerPayload,
} from '../models/banner.model';
import {
  BANNER_STATUS_FILTERS,
  getBannerPublishState,
  type BannerStatusFilter,
} from '../constants/banner.constants';

interface BannersState {
  /** Lista completa en el orden devuelto por la API (position, createdAt). */
  items: Banner[];
  searchQuery: string;
  statusFilter: BannerStatusFilter;
  isLoading: boolean;
  hasLoaded: boolean;
  isMutating: boolean;
  isReordering: boolean;
  error: string | null;
}

const optional = (value: string): string | undefined => {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
};

/** `YYYY-MM-DD` → `"YYYY-MM-DD"` tal cual: `new Date(isoDate)` del backend lo interpreta como medianoche UTC. */
const dateOrNull = (value: string | undefined): string | null | undefined => {
  if (value === undefined) return undefined;
  return value ? value : null;
};

const buildTranslations = (
  altTextEn: string | undefined,
): BannerTranslations | null | undefined => {
  if (altTextEn === undefined) return undefined;
  const trimmed = altTextEn.trim();
  return trimmed ? { en: { altText: trimmed } } : null;
};

export const BannersStore = signalStore(
  { providedIn: 'root' },
  withState<BannersState>(() => ({
    items: [],
    searchQuery: '',
    statusFilter: 'all',
    isLoading: false,
    hasLoaded: false,
    isMutating: false,
    isReordering: false,
    error: null,
  })),
  withComputed(({ items, searchQuery, statusFilter }) => {
    const now = () => new Date();
    return {
      isEmpty: computed(() => items().length === 0),
      filteredItems: computed(() => {
        const query = searchQuery().trim().toLowerCase();
        const filter = statusFilter();
        return items().filter((banner) => {
          if (query && !banner.name.toLowerCase().includes(query)) return false;
          if (filter === 'all') return true;
          if (filter === 'scheduled') return getBannerPublishState(banner, now()) === 'scheduled';
          if (filter === 'active') return getBannerPublishState(banner, now()) === 'active';
          return getBannerPublishState(banner, now()) === 'inactive';
        });
      }),
      stats: computed(() => {
        const all = items();
        const published = all.filter((banner) => getBannerPublishState(banner, now()) === 'active');
        return {
          total: all.length,
          published: published.length,
          unpublished: all.length - published.length,
        };
      }),
    };
  }),
  withMethods((store) => {
    const bannersService = inject(BannersService);
    const notificationsStore = inject(NotificationsStore);

    const notifyError = (title: string): void => {
      notificationsStore.add({ type: NOTIFICATION_TYPE.ERROR, title, message: '' });
    };

    const load = async (): Promise<void> => {
      if (store.isLoading()) return;
      patchState(store, { isLoading: true, error: null });
      try {
        const items = await firstValueFrom(bannersService.list());
        patchState(store, { items, hasLoaded: true });
      } catch {
        patchState(store, { error: 'No se pudieron cargar los banners.', hasLoaded: true });
        notifyError('Error al cargar banners');
      } finally {
        patchState(store, { isLoading: false });
      }
    };

    /** Presign (purpose "banner") + PUT del archivo → storage key. Lanza si falla cualquier paso. */
    const uploadImage = async (file: File, bannerId?: string): Promise<string> => {
      const presigned = await firstValueFrom(
        bannersService.requestPresignedUpload({
          fileName: file.name,
          contentType: file.type || 'application/octet-stream',
          bannerId,
        }),
      );
      await firstValueFrom(bannersService.uploadFile(presigned.uploadUrl, file));
      return presigned.key;
    };

    const valuesToCreatePayload = (
      values: BannerFormValues,
      desktopKey: string,
      mobileKey: string | undefined,
    ): CreateBannerPayload => ({
      name: values.name.trim(),
      altText: values.altText.trim(),
      imageDesktopKey: desktopKey,
      imageMobileKey: mobileKey,
      linkUrl: optional(values.linkUrl),
      isActive: values.isActive,
      startDate: dateOrNull(values.startDate) ?? undefined,
      endDate: dateOrNull(values.endDate) ?? undefined,
      translations: buildTranslations(values.altTextEn) ?? undefined,
    });

    const valuesToUpdatePayload = (
      values: BannerFormValues,
      keys: { desktopKey?: string; mobileKey?: string | null; removeMobile?: boolean },
    ): UpdateBannerPayload => {
      const payload: UpdateBannerPayload = {
        name: values.name.trim(),
        altText: values.altText.trim(),
        linkUrl: values.linkUrl.trim() ? values.linkUrl.trim() : null,
        isActive: values.isActive,
        startDate: dateOrNull(values.startDate),
        endDate: dateOrNull(values.endDate),
        translations: buildTranslations(values.altTextEn),
      };
      if (keys.desktopKey) payload.imageDesktopKey = keys.desktopKey;
      if (keys.removeMobile) payload.imageMobileKey = null;
      else if (keys.mobileKey) payload.imageMobileKey = keys.mobileKey;
      return payload;
    };

    return {
      load,
      refresh(): void {
        void load();
      },

      setSearchQuery(query: string): void {
        patchState(store, { searchQuery: query });
      },

      setStatusFilter(filter: BannerStatusFilter): void {
        patchState(store, { statusFilter: filter });
      },

      async loadBanner(id: string): Promise<Banner | null> {
        try {
          return await firstValueFrom(bannersService.getById(id));
        } catch {
          return null;
        }
      },

      /**
       * Crea el banner: primero sube las imágenes (presign purpose "banner" →
       * PUT → key) y solo después hace POST. Si una subida falla no se crea nada.
       */
      async create(
        values: BannerFormValues,
        desktopFile: File,
        mobileFile: File | null,
      ): Promise<Banner> {
        patchState(store, { isMutating: true });
        try {
          const desktopKey = await uploadImage(desktopFile);
          const mobileKey = mobileFile ? await uploadImage(mobileFile) : undefined;
          const created = await firstValueFrom(
            bannersService.create(valuesToCreatePayload(values, desktopKey, mobileKey)),
          );
          await load();
          notificationsStore.add({
            type: NOTIFICATION_TYPE.SUCCESS,
            title: 'Banner creado',
            message: 'El banner se creó correctamente.',
          });
          return created;
        } finally {
          patchState(store, { isMutating: false });
        }
      },

      /**
       * Actualiza el banner: solo sube los archivos nuevos (presign con
       * `bannerId` → PUT → key en el PATCH). `imageMobileKey: null` limpia la
       * imagen móvil; la de escritorio nunca se elimina.
       */
      async update(
        id: string,
        values: BannerFormValues,
        files: { desktopFile?: File | null; mobileFile?: File | null; removeMobile?: boolean },
      ): Promise<Banner> {
        patchState(store, { isMutating: true });
        try {
          const desktopKey = files.desktopFile
            ? await uploadImage(files.desktopFile, id)
            : undefined;
          const mobileKey = files.mobileFile ? await uploadImage(files.mobileFile, id) : undefined;
          const updated = await firstValueFrom(
            bannersService.update(
              id,
              valuesToUpdatePayload(values, {
                desktopKey,
                mobileKey,
                removeMobile: files.removeMobile,
              }),
            ),
          );
          await load();
          notificationsStore.add({
            type: NOTIFICATION_TYPE.SUCCESS,
            title: 'Banner actualizado',
            message: 'Los cambios del banner se guardaron correctamente.',
          });
          return updated;
        } finally {
          patchState(store, { isMutating: false });
        }
      },

      async toggleActive(banner: Banner): Promise<void> {
        patchState(store, { isMutating: true });
        try {
          const next = !banner.isActive;
          await firstValueFrom(bannersService.update(banner.id, { isActive: next }));
          patchState(store, {
            items: store
              .items()
              .map((item) => (item.id === banner.id ? { ...item, isActive: next } : item)),
          });
          notificationsStore.add({
            type: NOTIFICATION_TYPE.SUCCESS,
            title: next ? 'Banner activado' : 'Banner desactivado',
            message: `El banner quedó ${next ? 'activo' : 'inactivo'}.`,
          });
        } catch {
          notifyError('No se pudo cambiar el estado del banner');
        } finally {
          patchState(store, { isMutating: false });
        }
      },

      async remove(id: string): Promise<void> {
        patchState(store, { isMutating: true });
        try {
          await firstValueFrom(bannersService.remove(id));
          patchState(store, {
            items: store.items().filter((banner) => banner.id !== id),
          });
          notificationsStore.add({
            type: NOTIFICATION_TYPE.SUCCESS,
            title: 'Banner eliminado',
            message: 'El banner se eliminó correctamente.',
          });
        } catch {
          notifyError('No se pudo eliminar el banner');
        } finally {
          patchState(store, { isMutating: false });
        }
      },

      /**
       * Mueve un banner una posición dentro del orden completo (no el filtrado)
       * y persiste con PUT /order usando el conjunto exacto de ids. La UI solo
       * cambia si la API confirma; si falla se conserva el orden anterior.
       */
      async move(bannerId: string, direction: 'up' | 'down'): Promise<void> {
        if (store.isReordering() || store.isMutating()) return;
        const ordered = [...store.items()];
        const index = ordered.findIndex((banner) => banner.id === bannerId);
        const target = direction === 'up' ? index - 1 : index + 1;
        if (index === -1 || target < 0 || target >= ordered.length) return;

        const reordered = [...ordered];
        [reordered[index], reordered[target]] = [reordered[target], reordered[index]];

        patchState(store, { isReordering: true });
        try {
          await firstValueFrom(bannersService.reorder(reordered.map((banner) => banner.id)));
          patchState(store, { items: reordered });
        } catch {
          notifyError('No se pudo reordenar los banners');
        } finally {
          patchState(store, { isReordering: false });
        }
      },
    };
  }),
);

export { BANNER_STATUS_FILTERS };
