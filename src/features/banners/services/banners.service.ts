import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { BaseApiService } from '@core/http/services/base-api.service';
import { API_ENDPOINTS } from '@core/http/endpoints';

import type { Banner, CreateBannerPayload, UpdateBannerPayload } from '../models/banner.model';

export interface BannerPresignedUpload {
  uploadUrl: string;
  publicUrl: string;
  expiresInSeconds: number;
  key: string;
  bannerId?: string;
  purpose: string;
}

/**
 * CRUD administrativo de banners (`/api/admin/banners`). El listado devuelve
 * `AdminBanner[]` sin paginación (misma convención que offers). Las imágenes se
 * suben aparte vía presigned URL (`purpose: "banner"`) y se referencian por
 * storage key en los payloads.
 */
@Injectable({ providedIn: 'root' })
export class BannersService extends BaseApiService {
  list(): Observable<Banner[]> {
    return this.get<Banner[]>(API_ENDPOINTS.adminBanners);
  }

  getById(id: string): Observable<Banner> {
    return this.get<Banner>(`${API_ENDPOINTS.adminBanners}/${id}`);
  }

  create(payload: CreateBannerPayload): Observable<Banner> {
    return this.post<Banner>(API_ENDPOINTS.adminBanners, payload);
  }

  update(id: string, payload: UpdateBannerPayload): Observable<Banner> {
    return this.patch<Banner>(`${API_ENDPOINTS.adminBanners}/${id}`, payload);
  }

  remove(id: string): Observable<void> {
    return this.delete<void>(`${API_ENDPOINTS.adminBanners}/${id}`);
  }

  reorder(ids: string[]): Observable<{ updated: number }> {
    return this.put<{ updated: number }>(`${API_ENDPOINTS.adminBanners}/order`, { ids });
  }

  requestPresignedUpload(payload: {
    fileName: string;
    contentType: string;
    bannerId?: string;
  }): Observable<BannerPresignedUpload> {
    return this.post<BannerPresignedUpload>(API_ENDPOINTS.adminUploadsPresigned, {
      purpose: 'banner',
      ...payload,
    });
  }

  uploadFile(uploadUrl: string, file: File): Observable<void> {
    return this.put<void>(uploadUrl, file, {
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      timeoutMs: 30_000,
      skipAuth: true,
      skipLoading: true,
    });
  }
}
