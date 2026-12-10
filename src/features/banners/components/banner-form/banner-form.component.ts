import { ChangeDetectionStrategy, Component, effect, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIcon } from '@angular/material/icon';

import type { Banner, BannerFormValues } from '../../models/banner.model';
import { toDateInputValue } from '../../constants/banner.constants';
import { ImageUploadComponent } from '../../../products/components/image-upload/image-upload.component';

export interface BannerFormSubmit {
  values: BannerFormValues;
  desktopFile: File | null;
  mobileFile: File | null;
  removeMobile: boolean;
}

/**
 * Formulario de banner: información general, imágenes (desktop obligatoria,
 * móvil opcional) y publicación. Las fechas viajan como `YYYY-MM-DD` tal cual
 * las devuelve `<input type="date">` — el backend las interpreta como medianoche
 * UTC, igual que las compara `findPublished`.
 */
@Component({
  selector: 'app-banner-form',
  templateUrl: './banner-form.component.html',
  styleUrl: './banner-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, ImageUploadComponent, MatIcon],
})
export class BannerFormComponent {
  readonly banner = input<Banner | null>(null);
  readonly isCreate = input<boolean>(true);
  readonly submitting = input<boolean>(false);

  readonly submitted = output<BannerFormSubmit>();
  readonly cancelled = output<void>();

  protected readonly desktopFile = signal<File | null>(null);
  protected readonly mobileFile = signal<File | null>(null);
  protected readonly removeMobile = signal(false);
  protected readonly missingDesktopImage = signal(false);

  protected readonly form = new FormGroup({
    name: new FormControl('', { validators: [Validators.required] }),
    altText: new FormControl('', { validators: [Validators.required] }),
    altTextEn: new FormControl(''),
    linkUrl: new FormControl('', {
      validators: [
        (control) => {
          const value = control.value?.trim();
          if (!value) return null;
          if (value.startsWith('/') && !value.startsWith('//')) return null;
          try {
            const url = new URL(value);
            return url.protocol === 'http:' || url.protocol === 'https:' ? null : { linkUrl: true };
          } catch {
            return { linkUrl: true };
          }
        },
      ],
    }),
    isActive: new FormControl(true),
    startDate: new FormControl(''),
    endDate: new FormControl(''),
  });

  constructor() {
    effect(() => {
      const banner = this.banner();
      if (!banner) return;
      this.form.patchValue({
        name: banner.name,
        altText: banner.altText,
        altTextEn: banner.translations?.en?.altText ?? '',
        linkUrl: banner.linkUrl ?? '',
        isActive: banner.isActive,
        startDate: toDateInputValue(banner.startDate),
        endDate: toDateInputValue(banner.endDate),
      });
    });
  }

  protected onDesktopFileChange(file: File | null): void {
    this.desktopFile.set(file);
    if (file) this.missingDesktopImage.set(false);
  }

  protected onMobileFileChange(file: File | null): void {
    this.mobileFile.set(file);
    if (file) this.removeMobile.set(false);
  }

  protected onMobileRemoveChange(remove: boolean): void {
    this.removeMobile.set(remove);
    if (remove) this.mobileFile.set(null);
  }

  protected get dateRangeInvalid(): boolean {
    const { startDate, endDate } = this.form.controls;
    return (
      this.form.touched && !!startDate.value && !!endDate.value && startDate.value > endDate.value
    );
  }

  protected onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const needsDesktop = this.isCreate() && !this.desktopFile();
    if (needsDesktop) {
      this.missingDesktopImage.set(true);
      return;
    }

    const c = this.form.controls;
    this.submitted.emit({
      values: {
        name: c.name.value ?? '',
        altText: c.altText.value ?? '',
        altTextEn: c.altTextEn.value ?? '',
        linkUrl: c.linkUrl.value ?? '',
        isActive: c.isActive.value ?? true,
        startDate: c.startDate.value ?? '',
        endDate: c.endDate.value ?? '',
      },
      desktopFile: this.desktopFile(),
      mobileFile: this.mobileFile(),
      removeMobile: this.removeMobile(),
    });
  }

  protected onCancel(): void {
    this.cancelled.emit();
  }

  hasUnsavedChanges(): boolean {
    return (
      this.form.dirty ||
      this.desktopFile() !== null ||
      this.mobileFile() !== null ||
      this.removeMobile()
    );
  }
}
