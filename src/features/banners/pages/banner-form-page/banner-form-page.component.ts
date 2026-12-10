import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import {
  ConfirmDialogComponent,
  type ConfirmDialogData,
} from '@shared/components/confirm-dialog/confirm-dialog.component';
import { PageHeaderComponent } from '@shared/components/page-header/page-header.component';

import { BannersStore } from '../../state/banners.store';
import {
  BannerFormComponent,
  type BannerFormSubmit,
} from '../../components/banner-form/banner-form.component';
import type { Banner } from '../../models/banner.model';

@Component({
  selector: 'app-banner-form-page',
  templateUrl: './banner-form-page.component.html',
  styleUrl: './banner-form-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeaderComponent, BannerFormComponent],
})
export class BannerFormPageComponent {
  protected readonly store = inject(BannersStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly dialog = inject(MatDialog);

  protected readonly bannerForm = viewChild(BannerFormComponent);
  protected readonly banner = signal<Banner | null>(null);
  protected readonly isCreate = signal(false);
  protected readonly isLoadingBanner = signal(false);

  constructor() {
    const mode = this.route.snapshot.data['mode'];
    this.isCreate.set(mode !== 'edit');

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isLoadingBanner.set(true);
      void this.store.loadBanner(id).then((banner) => {
        this.banner.set(banner);
        this.isLoadingBanner.set(false);
      });
    }
  }

  protected get submitting(): boolean {
    return this.store.isMutating();
  }

  protected async onSubmitted(submit: BannerFormSubmit): Promise<void> {
    const create = this.isCreate();
    try {
      if (create) {
        if (!submit.desktopFile) return;
        await this.store.create(submit.values, submit.desktopFile, submit.mobileFile);
      } else {
        const id = this.route.snapshot.paramMap.get('id');
        if (!id) return;
        await this.store.update(id, submit.values, {
          desktopFile: submit.desktopFile,
          mobileFile: submit.mobileFile,
          removeMobile: submit.removeMobile,
        });
      }
      await this.router.navigate(['/banners']);
    } catch {
      // El error ya se notifica vía ErrorInterceptor; el formulario permanece.
    }
  }

  protected async onCancel(): Promise<void> {
    if (this.bannerForm()?.hasUnsavedChanges()) {
      const confirmed = await this.confirmDiscard();
      if (!confirmed) return;
    }
    await this.router.navigate(['/banners']);
  }

  private async confirmDiscard(): Promise<boolean | undefined> {
    return firstValueFrom(
      this.dialog
        .open<ConfirmDialogComponent, ConfirmDialogData, boolean>(ConfirmDialogComponent, {
          data: {
            title: 'Descartar cambios',
            message: 'Tienes cambios sin guardar. ¿Deseas salir sin guardar?',
            confirmLabel: 'Descartar',
            cancelLabel: 'Seguir editando',
          },
        })
        .afterClosed(),
    );
  }
}
