import { ChangeDetectionStrategy, Component, ViewChild, input, output } from '@angular/core';
import type { OnInit, TemplateRef } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';

import { DataTableComponent } from '@shared/components/data-table/data-table.component';
import type { TableAction, TableActionEvent, TableColumn } from '@shared/models/table.model';
import { resolveDashboardImageUrl } from '@features/products/utils/product-image.util';

import type { Banner } from '../../models/banner.model';
import {
  BANNER_PUBLISH_BADGE,
  formatBannerDateRange,
  getBannerPublishState,
} from '../../constants/banner.constants';

@Component({
  selector: 'app-banners-table',
  templateUrl: './banners-table.component.html',
  styleUrl: './banners-table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataTableComponent, MatIcon, MatTooltip, NgOptimizedImage],
})
export class BannersTableComponent implements OnInit {
  /** Filas visibles (ya filtradas/buscadas). */
  readonly items = input<Banner[]>([]);
  /** Orden completo para calcular los límites de reordenamiento. */
  readonly allItems = input<Banner[]>([]);
  readonly loading = input<boolean>(false);
  /** Deshabilita las flechas de reordenamiento durante mutaciones. */
  readonly reordering = input<boolean>(false);

  readonly actionClicked = output<TableActionEvent<Banner>>();

  @ViewChild('bannerCell', { static: true })
  private bannerCell?: TemplateRef<{ $implicit: Banner }>;
  @ViewChild('imagesCell', { static: true })
  private imagesCell?: TemplateRef<{ $implicit: Banner }>;

  protected columns: TableColumn<Banner>[] = [];

  protected readonly actions: TableAction<Banner>[] = [
    {
      id: 'move-up',
      label: 'Subir posición',
      icon: 'arrow_upward',
      disabled: (row) => this.isMoveDisabled(row, 'up'),
    },
    {
      id: 'move-down',
      label: 'Bajar posición',
      icon: 'arrow_downward',
      disabled: (row) => this.isMoveDisabled(row, 'down'),
    },
    { id: 'edit', label: 'Editar', icon: 'edit' },
    {
      id: 'toggle',
      label: 'Desactivar',
      icon: 'toggle_off',
      visible: (row) => row.isActive,
    },
    {
      id: 'toggle',
      label: 'Activar',
      icon: 'toggle_on',
      visible: (row) => !row.isActive,
    },
    { id: 'delete', label: 'Eliminar', icon: 'delete' },
  ];

  protected readonly emptyTitle = 'Sin banners';
  protected readonly emptyMessage = 'No hay banners que coincidan con el filtro actual.';

  ngOnInit(): void {
    this.columns = [
      { key: 'name', header: 'Banner', cellTemplate: this.bannerCell },
      {
        key: 'estado',
        header: 'Estado',
        badge: (row) => {
          const state = getBannerPublishState(row);
          return BANNER_PUBLISH_BADGE[state];
        },
      },
      {
        key: 'position',
        header: 'Posición',
        cell: (row) => String(row.position),
        hideOnMobile: true,
      },
      {
        key: 'vigencia',
        header: 'Vigencia',
        cell: (row) => formatBannerDateRange(row.startDate, row.endDate),
        hideOnMobile: true,
      },
      { key: 'images', header: 'Imágenes', cellTemplate: this.imagesCell, hideOnMobile: true },
    ];
  }

  protected readonly resolveImage = resolveDashboardImageUrl;

  protected imageAlt(row: Banner): string {
    return row.altText || row.name;
  }

  private isMoveDisabled(row: Banner, direction: 'up' | 'down'): boolean {
    if (this.reordering()) return true;
    const ordered = this.allItems();
    const index = ordered.findIndex((banner) => banner.id === row.id);
    if (index === -1) return true;
    return direction === 'up' ? index === 0 : index === ordered.length - 1;
  }

  onAction(event: TableActionEvent<Banner>): void {
    this.actionClicked.emit(event);
  }
}
