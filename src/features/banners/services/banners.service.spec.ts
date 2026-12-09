import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { SKIP_AUTH, SKIP_LOADING } from '@core/http/tokens/http-context.tokens';

import { BannersService } from './banners.service';
import type { CreateBannerPayload, UpdateBannerPayload } from '../models/banner.model';

const ADMIN_BANNERS = 'http://localhost:3000/api/admin/banners';
const PRESIGNED = 'http://localhost:3000/api/admin/uploads/presigned';

function makeBanner(overrides: Record<string, unknown> = {}) {
  return {
    id: 'b1',
    name: 'Banner inicio',
    imageDesktopKey: 'banners/pending/d.webp',
    imageMobileKey: null,
    altText: 'Alt ES',
    linkUrl: '/ofertas',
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

describe('BannersService', () => {
  let service: BannersService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(BannersService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('list hace GET a /admin/banners y devuelve el array', () => {
    let result: unknown;
    service.list().subscribe((res) => (result = res));

    const req = httpMock.expectOne(ADMIN_BANNERS);
    expect(req.request.method).toBe('GET');
    req.flush({ success: true, data: [makeBanner()] });

    expect(result).toEqual([makeBanner()]);
  });

  it('getById hace GET a /admin/banners/:id', () => {
    let result: unknown;
    service.getById('b1').subscribe((res) => (result = res));

    const req = httpMock.expectOne(`${ADMIN_BANNERS}/b1`);
    expect(req.request.method).toBe('GET');
    req.flush({ success: true, data: makeBanner() });

    expect((result as { id: string }).id).toBe('b1');
  });

  it('create hace POST con el payload completo', () => {
    const payload: CreateBannerPayload = {
      name: 'Banner inicio',
      altText: 'Alt ES',
      imageDesktopKey: 'banners/pending/d.webp',
      imageMobileKey: 'banners/pending/m.webp',
      linkUrl: '/ofertas',
      isActive: true,
      startDate: '2026-01-01',
      endDate: null,
      translations: { en: { altText: 'Alt EN' } },
    };

    let result: unknown;
    service.create(payload).subscribe((res) => (result = res));

    const req = httpMock.expectOne(ADMIN_BANNERS);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush({ success: true, data: makeBanner() });

    expect(result).toBeTruthy();
  });

  it('update hace PATCH parcial', () => {
    const payload: UpdateBannerPayload = { isActive: false, imageMobileKey: null };

    service.update('b1', payload).subscribe();

    const req = httpMock.expectOne(`${ADMIN_BANNERS}/b1`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual(payload);
    req.flush({ success: true, data: makeBanner({ isActive: false }) });
  });

  it('remove hace DELETE a /admin/banners/:id', () => {
    let completed = false;
    service.remove('b1').subscribe({ complete: () => (completed = true) });

    const req = httpMock.expectOne(`${ADMIN_BANNERS}/b1`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(true);
  });

  it('reorder hace PUT a /admin/banners/order con el conjunto de ids', () => {
    service.reorder(['b2', 'b1']).subscribe();

    const req = httpMock.expectOne(`${ADMIN_BANNERS}/order`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ ids: ['b2', 'b1'] });
    req.flush({ success: true, data: { updated: 2 } });
  });

  it('requestPresignedUpload envía purpose "banner" y bannerId opcional', () => {
    const presigned = {
      uploadUrl: 'https://bucket.t3.storage.dev/upload?sig=abc',
      publicUrl: 'https://bucket.t3.storage.dev/banners/b1/x.webp',
      expiresInSeconds: 600,
      key: 'banners/b1/x.webp',
      bannerId: 'b1',
      purpose: 'banner',
    };

    service
      .requestPresignedUpload({
        fileName: 'desktop.webp',
        contentType: 'image/webp',
        bannerId: 'b1',
      })
      .subscribe();

    const req = httpMock.expectOne(PRESIGNED);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      purpose: 'banner',
      fileName: 'desktop.webp',
      contentType: 'image/webp',
      bannerId: 'b1',
    });
    req.flush({ success: true, data: presigned });
  });

  it('uploadFile hace PUT absoluto con el File, Content-Type y sin auth', () => {
    const url = 'https://bucket.t3.storage.dev/upload?sig=abc';
    const file = new File(['x'], 'desktop.webp', { type: 'image/webp' });

    let completed = false;
    service.uploadFile(url, file).subscribe({ complete: () => (completed = true) });

    const req = httpMock.expectOne(url);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toBe(file);
    expect(req.request.headers.get('Content-Type')).toBe('image/webp');
    expect(req.request.context.get(SKIP_AUTH)).toBe(true);
    expect(req.request.context.get(SKIP_LOADING)).toBe(true);
    req.flush({});

    expect(completed).toBe(true);
  });
});
