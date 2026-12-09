import type { Routes } from '@angular/router';

import { roleGuard, type RoleRoute } from '@core/guards/role.guard';

export const bannersRoutes: Routes = [
  {
    path: '',
    title: 'Banners',
    canActivate: [roleGuard],
    data: { roles: ['admin'] } as RoleRoute['data'],
    loadComponent: () =>
      import('@features/banners/pages/banners-page/banners-page.component').then(
        (m) => m.BannersPageComponent,
      ),
  },
  {
    path: 'new',
    title: 'Nuevo banner',
    canActivate: [roleGuard],
    data: { roles: ['admin'], mode: 'create' } as RoleRoute['data'] & { mode: 'create' },
    loadComponent: () =>
      import('@features/banners/pages/banner-form-page/banner-form-page.component').then(
        (m) => m.BannerFormPageComponent,
      ),
  },
  {
    path: ':id/edit',
    title: 'Editar banner',
    canActivate: [roleGuard],
    data: { roles: ['admin'], mode: 'edit' } as RoleRoute['data'] & { mode: 'edit' },
    loadComponent: () =>
      import('@features/banners/pages/banner-form-page/banner-form-page.component').then(
        (m) => m.BannerFormPageComponent,
      ),
  },
];
