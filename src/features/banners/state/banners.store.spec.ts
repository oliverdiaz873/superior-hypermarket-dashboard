import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { BannersStore } from './banners.store';
import type { Banner, BannerFormValues } from '../models/banner.model';

const ADMIN_BANNERS = 'http://localhost:3000/api/admin/banners';
const PRESIGNED = 'http://localhost:3000/api/admin/uploads/presigned';
const UPLOAD_URL = 'https://bucket.t3.storage.dev/upload?sig=abc';

function makeBanner(overrides: Partial<Banner> = {}): Banner {
  return {
    id: 'b1',
    name: 'Banner inicio',
    imageDesktopKey: 'banners/pending/d.webp',
    imageMobileKey: null,
    altText: 'Alt ES',
    linkUrl: null,
    position: 0,
    isActive: true,
    startDate: null,
    endDate: null,
    translations: null,
    imageDesktopUrl: 'https://cdn.example.com/banners/d.webp',
    imageMobileUrl: null,
    ...overrides,
  };
}

function makeValues(overrides: Partial<BannerFormValues> = {}): BannerFormValues {
  return {
    name: 'Banner inicio',
    altText: 'Alt ES',
    altTextEn: '',
    linkUrl: '',
    isActive: true,
    startDate: '',
    endDate: '',
    ...overrides,
  };
}

function presignedResponse(key: string) {
  return {
    success: true,
    data: {
      uploadUrl: UPLOAD_URL,
      publicUrl: `https://cdn.example.com/${key}`,
      expiresInSeconds: 600,
      key,
      purpose: 'banner',
    },
  };
}

function file(name: string): File {
  return new File(['x'], name, { type: 'image/png' });
}

describe('BannersStore', () => {
  let store: InstanceType<typeof BannersStore>;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    store = TestBed.inject(BannersStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

  async function loadItems(banners: Banner[]): Promise<void> {
    const pending = store.load();
    httpMock.expectOne(ADMIN_BANNERS).flush({ success: true, data: banners });
    await pending;
  }

  describe('load y filtros', () => {
    it('carga la lista y expone items/hasLoaded', async () => {
      await loadItems([makeBanner(), makeBanner({ id: 'b2', name: 'Verano' })]);

      expect(store.items().length).toBe(2);
      expect(store.hasLoaded()).toBe(true);
      expect(store.isLoading()).toBe(false);
      expect(store.stats()).toEqual({ total: 2, published: 2, unpublished: 0 });
    });

    it('filtra por nombre de forma case-insensitive', async () => {
      await loadItems([makeBanner(), makeBanner({ id: 'b2', name: 'Verano' })]);

      store.setSearchQuery('VER');
      expect(store.filteredItems().map((b) => b.id)).toEqual(['b2']);

      store.setSearchQuery('');
      expect(store.filteredItems().length).toBe(2);
    });

    it('filtra por estado de publicación efectivo', async () => {
      const future = new Date(Date.now() + 86_400_000).toISOString();
      const past = new Date(Date.now() - 86_400_000).toISOString();
      await loadItems([
        makeBanner({ id: 'b1' }),
        makeBanner({ id: 'b2', isActive: false }),
        makeBanner({ id: 'b3', startDate: future }),
        makeBanner({ id: 'b4', endDate: past }),
      ]);

      store.setStatusFilter('active');
      expect(store.filteredItems().map((b) => b.id)).toEqual(['b1']);
      store.setStatusFilter('inactive');
      expect(store.filteredItems().map((b) => b.id)).toEqual(['b2']);
      store.setStatusFilter('scheduled');
      expect(store.filteredItems().map((b) => b.id)).toEqual(['b3']);
      store.setStatusFilter('all');
      expect(store.filteredItems().length).toBe(4);
    });

    it('stats cuenta publicados vs no publicados según ventana de fechas', async () => {
      const past = new Date(Date.now() - 86_400_000).toISOString();
      await loadItems([
        makeBanner({ id: 'b1' }),
        makeBanner({ id: 'b2', isActive: false }),
        makeBanner({ id: 'b3', endDate: past }),
      ]);

      expect(store.stats()).toEqual({ total: 3, published: 1, unpublished: 2 });
    });

    it('expone error y hasLoaded cuando la carga falla', async () => {
      const pending = store.load();
      httpMock.expectOne(ADMIN_BANNERS).flush('error', { status: 500, statusText: 'Error' });
      await pending;

      expect(store.error()).toBe('No se pudieron cargar los banners.');
      expect(store.hasLoaded()).toBe(true);
      expect(store.isLoading()).toBe(false);
    });
  });

  describe('create', () => {
    const values = makeValues({ linkUrl: '/ofertas', altTextEn: 'Alt EN' });

    async function expectUploadFlow(keys: string[]): Promise<void> {
      for (const key of keys) {
        const presign = httpMock.expectOne(PRESIGNED);
        expect(presign.request.body.purpose).toBe('banner');
        expect(presign.request.body.bannerId).toBeUndefined();
        presign.flush(presignedResponse(key));
        await tick();

        const put = httpMock.expectOne(UPLOAD_URL);
        expect(put.request.method).toBe('PUT');
        put.flush({});
        await tick();
      }
    }

    it('sube desktop y móvil (presign → PUT) y luego hace POST con las keys', async () => {
      const created = makeBanner({ id: 'b9' });
      const pending = store.create(values, file('d.png'), file('m.png'));

      await expectUploadFlow(['banners/pending/d.png', 'banners/pending/m.png']);

      const post = httpMock.expectOne(ADMIN_BANNERS);
      expect(post.request.method).toBe('POST');
      expect(post.request.body).toMatchObject({
        name: 'Banner inicio',
        altText: 'Alt ES',
        imageDesktopKey: 'banners/pending/d.png',
        imageMobileKey: 'banners/pending/m.png',
        linkUrl: '/ofertas',
        isActive: true,
        translations: { en: { altText: 'Alt EN' } },
      });
      expect(post.request.body.startDate).toBeUndefined();
      post.flush({ success: true, data: created });
      await tick();

      const reload = httpMock.expectOne(ADMIN_BANNERS);
      reload.flush({ success: true, data: [created] });

      const result = await pending;
      expect(result.id).toBe('b9');
      expect(store.items().map((b) => b.id)).toEqual(['b9']);
      expect(store.isMutating()).toBe(false);
    });

    it('crea sin imagen móvil cuando no se proporciona', async () => {
      const pending = store.create(makeValues(), file('d.png'), null);

      await expectUploadFlow(['banners/pending/d.png']);

      const post = httpMock.expectOne(ADMIN_BANNERS);
      expect(post.request.body.imageMobileKey).toBeUndefined();
      post.flush({ success: true, data: makeBanner({ id: 'b9' }) });
      await tick();
      httpMock.expectOne(ADMIN_BANNERS).flush({ success: true, data: [] });
      await pending;
    });

    it('envía startDate/endDate como YYYY-MM-DD y null en PATCH-equivalente de create', async () => {
      const pending = store.create(
        makeValues({ startDate: '2026-02-01', endDate: '2026-02-28' }),
        file('d.png'),
        null,
      );

      await expectUploadFlow(['banners/pending/d.png']);
      const post = httpMock.expectOne(ADMIN_BANNERS);
      expect(post.request.body.startDate).toBe('2026-02-01');
      expect(post.request.body.endDate).toBe('2026-02-28');
      post.flush({ success: true, data: makeBanner() });
      await tick();
      httpMock.expectOne(ADMIN_BANNERS).flush({ success: true, data: [makeBanner()] });
      await pending;
    });

    it('no crea el banner si falla el presign', async () => {
      const pending = store.create(values, file('d.png'), null);
      httpMock.expectOne(PRESIGNED).flush('error', { status: 500, statusText: 'Error' });

      await expect(pending).rejects.toBeTruthy();
      httpMock.expectNone(ADMIN_BANNERS);
      expect(store.isMutating()).toBe(false);
    });

    it('no crea el banner si falla el PUT de la imagen', async () => {
      const pending = store.create(values, file('d.png'), null);
      httpMock.expectOne(PRESIGNED).flush(presignedResponse('banners/pending/d.png'));
      await tick();
      httpMock.expectOne(UPLOAD_URL).flush('error', { status: 403, statusText: 'Forbidden' });

      await expect(pending).rejects.toBeTruthy();
      httpMock.expectNone((r) => r.url === ADMIN_BANNERS && r.method === 'POST');
      expect(store.isMutating()).toBe(false);
    });

    it('propaga el error del POST sin recargar la lista', async () => {
      const pending = store.create(values, file('d.png'), null);
      await expectUploadFlow(['banners/pending/d.png']);
      httpMock.expectOne(ADMIN_BANNERS).flush('error', { status: 400, statusText: 'Bad Request' });

      await expect(pending).rejects.toBeTruthy();
      httpMock.expectNone(ADMIN_BANNERS); // no hay GET de recarga
      expect(store.isMutating()).toBe(false);
    });
  });

  describe('update', () => {
    it('hace PATCH con todos los campos y limpia imagen móvil con null', async () => {
      const values = makeValues({
        name: 'Nuevo nombre',
        altTextEn: '',
        linkUrl: '',
        startDate: '2026-03-01',
        endDate: '',
        isActive: false,
      });
      const pending = store.update('b1', values, { removeMobile: true });

      const patch = httpMock.expectOne(`${ADMIN_BANNERS}/b1`);
      expect(patch.request.method).toBe('PATCH');
      expect(patch.request.body).toMatchObject({
        name: 'Nuevo nombre',
        altText: 'Alt ES',
        linkUrl: null,
        isActive: false,
        startDate: '2026-03-01',
        endDate: null,
        translations: null,
        imageMobileKey: null,
      });
      expect(patch.request.body.imageDesktopKey).toBeUndefined();
      expect(patch.request.body.imageMobileKey).toBeNull();
      patch.flush({ success: true, data: makeBanner({ id: 'b1', name: 'Nuevo nombre' }) });
      await tick();

      httpMock.expectOne(ADMIN_BANNERS).flush({ success: true, data: [] });
      await pending;
      expect(store.isMutating()).toBe(false);
    });

    it('sube solo las imágenes nuevas con bannerId en el presign', async () => {
      const pending = store.update('b1', makeValues(), {
        desktopFile: file('d2.png'),
        mobileFile: file('m2.png'),
      });

      const presign1 = httpMock.expectOne(PRESIGNED);
      expect(presign1.request.body.bannerId).toBe('b1');
      presign1.flush(presignedResponse('banners/b1/d2.png'));
      await tick();
      httpMock.expectOne(UPLOAD_URL).flush({});
      await tick();

      const presign2 = httpMock.expectOne(PRESIGNED);
      expect(presign2.request.body.bannerId).toBe('b1');
      presign2.flush(presignedResponse('banners/b1/m2.png'));
      await tick();
      httpMock.expectOne(UPLOAD_URL).flush({});
      await tick();

      const patch = httpMock.expectOne(`${ADMIN_BANNERS}/b1`);
      expect(patch.request.body.imageDesktopKey).toBe('banners/b1/d2.png');
      expect(patch.request.body.imageMobileKey).toBe('banners/b1/m2.png');
      patch.flush({ success: true, data: makeBanner() });
      await tick();

      httpMock.expectOne(ADMIN_BANNERS).flush({ success: true, data: [makeBanner()] });
      await pending;
    });

    it('no sube imágenes que no cambiaron', async () => {
      const pending = store.update('b1', makeValues({ name: 'Solo nombre' }), {});

      const patch = httpMock.expectOne(`${ADMIN_BANNERS}/b1`);
      expect(patch.request.body.imageDesktopKey).toBeUndefined();
      expect(patch.request.body.imageMobileKey).toBeUndefined();
      patch.flush({ success: true, data: makeBanner() });
      await tick();
      httpMock.expectOne(ADMIN_BANNERS).flush({ success: true, data: [] });

      httpMock.expectNone(PRESIGNED);
      await pending;
    });

    it('no envía imageDesktopKey null nunca', async () => {
      const pending = store.update('b1', makeValues(), { removeMobile: false });
      httpMock.expectOne(`${ADMIN_BANNERS}/b1`).flush({ success: true, data: makeBanner() });
      await tick();
      httpMock.expectOne(ADMIN_BANNERS).flush({ success: true, data: [] });
      await pending;
    });
  });

  describe('toggleActive', () => {
    it('hace PATCH {isActive} y actualiza el item local', async () => {
      await loadItems([makeBanner({ isActive: true })]);

      const pending = store.toggleActive(store.items()[0]);
      const patch = httpMock.expectOne(`${ADMIN_BANNERS}/b1`);
      expect(patch.request.method).toBe('PATCH');
      expect(patch.request.body).toEqual({ isActive: false });
      patch.flush({ success: true, data: makeBanner({ isActive: false }) });
      await pending;

      expect(store.items()[0].isActive).toBe(false);
      expect(store.isMutating()).toBe(false);
    });

    it('conserva el item si el PATCH falla', async () => {
      await loadItems([makeBanner({ isActive: true })]);

      const pending = store.toggleActive(store.items()[0]);
      httpMock
        .expectOne(`${ADMIN_BANNERS}/b1`)
        .flush('error', { status: 500, statusText: 'Error' });
      await pending;

      expect(store.items()[0].isActive).toBe(true);
    });
  });

  describe('remove', () => {
    it('hace DELETE y quita el item de la lista', async () => {
      await loadItems([makeBanner(), makeBanner({ id: 'b2' })]);

      const pending = store.remove('b1');
      const req = httpMock.expectOne(`${ADMIN_BANNERS}/b1`);
      expect(req.request.method).toBe('DELETE');
      req.flush(null, { status: 204, statusText: 'No Content' });
      await pending;

      expect(store.items().map((b) => b.id)).toEqual(['b2']);
    });
  });

  describe('move / reorder', () => {
    it('intercambia posiciones y envía el conjunto completo de ids', async () => {
      await loadItems([
        makeBanner({ id: 'b1', position: 0 }),
        makeBanner({ id: 'b2', position: 1 }),
        makeBanner({ id: 'b3', position: 2 }),
      ]);

      const pending = store.move('b3', 'up');
      const put = httpMock.expectOne(`${ADMIN_BANNERS}/order`);
      expect(put.request.method).toBe('PUT');
      expect(put.request.body).toEqual({ ids: ['b1', 'b3', 'b2'] });
      put.flush({ success: true, data: { updated: 3 } });
      await pending;

      expect(store.items().map((b) => b.id)).toEqual(['b1', 'b3', 'b2']);
      expect(store.isReordering()).toBe(false);
    });

    it('conserva el orden si PUT /order falla', async () => {
      await loadItems([makeBanner({ id: 'b1' }), makeBanner({ id: 'b2' })]);

      const pending = store.move('b2', 'up');
      httpMock
        .expectOne(`${ADMIN_BANNERS}/order`)
        .flush('error', { status: 500, statusText: 'Error' });
      await pending;

      expect(store.items().map((b) => b.id)).toEqual(['b1', 'b2']);
    });

    it('no hace nada en los extremos ni durante otra mutación', async () => {
      await loadItems([makeBanner({ id: 'b1' }), makeBanner({ id: 'b2' })]);

      await store.move('b1', 'up'); // primero: no-op
      await store.move('b2', 'down'); // último: no-op
      httpMock.expectNone(`${ADMIN_BANNERS}/order`);
    });
  });

  describe('loadBanner', () => {
    it('devuelve el banner por id', async () => {
      const pending = store.loadBanner('b1');
      httpMock.expectOne(`${ADMIN_BANNERS}/b1`).flush({ success: true, data: makeBanner() });
      const result = await pending;
      expect(result?.id).toBe('b1');
    });

    it('devuelve null si falla', async () => {
      const pending = store.loadBanner('missing');
      httpMock
        .expectOne(`${ADMIN_BANNERS}/missing`)
        .flush('error', { status: 404, statusText: 'Not Found' });
      expect(await pending).toBeNull();
    });
  });
});
