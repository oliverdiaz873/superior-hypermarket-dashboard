import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';

import { PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { EmptyStateComponent } from '@shared/components/empty-state/empty-state.component';
import { StatCardComponent } from '@shared/components/stat-card/stat-card.component';
import {
  ConfirmDialogComponent,
  type ConfirmDialogData,
} from '@shared/components/confirm-dialog/confirm-dialog.component';
import type { TableActionEvent } from '@shared/models/table.model';

import { BannersStore } from '../../state/banners.store';
import { BannersToolbarComponent } from '../../components/banners-toolbar/banners-toolbar.component';
import { BannersTableComponent } from '../../components/banners-table/banners-table.component';
import type { Banner } from '../../models/banner.model';

@Component({
  selector: 'app-banners-page',
  templateUrl: './banners-page.component.html',
  styleUrl: './banners-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    PageHeaderComponent,
    EmptyStateComponent,
    StatCardComponent,
    BannersToolbarComponent,
    BannersTableComponent,
  ],
})
export class BannersPageComponent {
  protected readonly store = inject(BannersStore);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);

  protected readonly loading = computed(() => this.store.isLoading() && !this.store.hasLoaded());
  protected readonly showTable = computed(
    () => this.store.hasLoaded() && this.store.filteredItems().length > 0,
  );
  protected readonly showError = computed(
    () => this.store.hasLoaded() && this.store.error() !== null,
  );

  protected readonly emptyTitle = computed(() =>
    this.store.isEmpty() ? 'Sin banners' : 'Sin coincidencias',
  );
  protected readonly emptyMessage = computed(() =>
    this.store.isEmpty()
      ? 'Aún no hay banners en el carrusel. Crea el primero con el botón "Crear banner".'
      : 'No hay banners que coincidan con la búsqueda o el filtro actual.',
  );

  constructor() {
    void this.store.load();
  }

  protected onCreate(): void {
    void this.router.navigate(['/banners/new']);
  }

  protected onAction(event: TableActionEvent<Banner>): void {
    switch (event.actionId) {
      case 'edit':
        void this.router.navigate(['/banners', event.row.id, 'edit']);
        return;
      case 'toggle':
        void this.store.toggleActive(event.row);
        return;
      case 'delete':
        this.confirmDelete(event.row);
        return;
      case 'move-up':
        void this.store.move(event.row.id, 'up');
        return;
      case 'move-down':
        void this.store.move(event.row.id, 'down');
        return;
    }
  }

  protected retry(): void {
    void this.store.load();
  }

  private confirmDelete(banner: Banner): void {
    const ref = this.dialog.open<ConfirmDialogComponent, ConfirmDialogData>(
      ConfirmDialogComponent,
      {
        data: {
          title: 'Eliminar banner',
          message: `¿Eliminar el banner "${banner.name}"? Esta acción no se puede deshacer.`,
          confirmLabel: 'Eliminar',
          cancelLabel: 'Cancelar',
        },
      },
    );
    ref.afterClosed().subscribe((confirmed) => {
      if (confirmed) void this.store.remove(banner.id);
    });
  }
}
