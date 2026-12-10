import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { MatIconButton } from '@angular/material/button';
import { MatTooltip } from '@angular/material/tooltip';

import { FilterSelectComponent } from '@shared/components/filter-select/filter-select.component';
import { SearchInputComponent } from '@shared/components/search-input/search-input.component';

import { BannersStore } from '../../state/banners.store';
import { BANNER_STATUS_OPTIONS, type BannerStatusFilter } from '../../constants/banner.constants';

@Component({
  selector: 'app-banners-toolbar',
  templateUrl: './banners-toolbar.component.html',
  styleUrl: './banners-toolbar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FilterSelectComponent, SearchInputComponent, MatIcon, MatIconButton, MatTooltip],
})
export class BannersToolbarComponent {
  protected readonly store = inject(BannersStore);
  protected readonly statusOptions = [...BANNER_STATUS_OPTIONS];

  readonly createClicked = output<void>();

  onStatus(value: string): void {
    this.store.setStatusFilter(value as BannerStatusFilter);
  }

  onSearch(value: string): void {
    this.store.setSearchQuery(value);
  }
}
