import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BannerFormComponent, type BannerFormSubmit } from './banner-form.component';
import type { Banner } from '../../models/banner.model';

interface FormAccess {
  form: {
    setValue(v: unknown): void;
    markAllAsTouched(): void;
    markAsDirty(): void;
  };
  onDesktopFileChange(file: File | null): void;
  onMobileFileChange(file: File | null): void;
  onMobileRemoveChange(remove: boolean): void;
}

function ref(component: BannerFormComponent): FormAccess {
  return component as unknown as FormAccess;
}

function makeBanner(overrides: Partial<Banner> = {}): Banner {
  return {
    id: 'b1',
    name: 'Banner inicio',
    imageDesktopKey: 'banners/b1/d.webp',
    imageMobileKey: 'banners/b1/m.webp',
    altText: 'Alt ES',
    linkUrl: '/ofertas',
    position: 0,
    isActive: true,
    startDate: '2026-01-15T00:00:00.000Z',
    endDate: null,
    translations: { en: { altText: 'Alt EN' } },
    imageDesktopUrl: 'https://cdn.example.com/d.webp',
    imageMobileUrl: 'https://cdn.example.com/m.webp',
    ...overrides,
  };
}

describe('BannerFormComponent', () => {
  let fixture: ComponentFixture<BannerFormComponent>;
  let component: BannerFormComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [BannerFormComponent] }).compileComponents();
    fixture = TestBed.createComponent(BannerFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  function submit(): BannerFormSubmit | undefined {
    let emitted: BannerFormSubmit | undefined;
    component.submitted.subscribe((value) => (emitted = value));
    (component as unknown as { onSubmit(): void }).onSubmit();
    return emitted;
  }

  const validValues = {
    name: 'Banner inicio',
    altText: 'Alt ES',
    altTextEn: 'Alt EN',
    linkUrl: '/ofertas',
    isActive: true,
    startDate: '2026-01-15',
    endDate: '2026-02-15',
  };

  describe('modo create', () => {
    it('exige imagen de escritorio además del formulario válido', () => {
      ref(component).form.setValue(validValues);
      expect(submit()).toBeUndefined();
      expect(
        (component as unknown as { missingDesktopImage: () => boolean }).missingDesktopImage(),
      ).toBe(true);
    });

    it('emite values + desktopFile/mobileFile cuando todo es válido', () => {
      ref(component).form.setValue(validValues);
      const desktop = new File(['d'], 'd.png', { type: 'image/png' });
      const mobile = new File(['m'], 'm.png', { type: 'image/png' });
      ref(component).onDesktopFileChange(desktop);
      ref(component).onMobileFileChange(mobile);

      const emitted = submit();
      expect(emitted?.values).toEqual(validValues);
      expect(emitted?.desktopFile).toBe(desktop);
      expect(emitted?.mobileFile).toBe(mobile);
      expect(emitted?.removeMobile).toBe(false);
    });

    it('emite removeMobile=true cuando se elimina la imagen móvil', () => {
      ref(component).form.setValue(validValues);
      ref(component).onDesktopFileChange(new File(['d'], 'd.png', { type: 'image/png' }));
      ref(component).onMobileRemoveChange(true);

      const emitted = submit();
      expect(emitted?.mobileFile).toBeNull();
      expect(emitted?.removeMobile).toBe(true);
    });

    it('no emite si faltan campos requeridos', () => {
      ref(component).form.setValue({ ...validValues, name: '', altText: '' });
      ref(component).onDesktopFileChange(new File(['d'], 'd.png', { type: 'image/png' }));
      expect(submit()).toBeUndefined();
    });

    it('rechaza linkUrl con esquema no permitido o protocol-relative', () => {
      for (const bad of ['javascript:alert(1)', 'ftp://x.com/a', '//evil.com', 'notaurl']) {
        ref(component).form.setValue({ ...validValues, linkUrl: bad });
        ref(component).onDesktopFileChange(new File(['d'], 'd.png', { type: 'image/png' }));
        expect(submit()).toBeUndefined();
      }
    });

    it('acepta linkUrl interno y http(s)', () => {
      ref(component).onDesktopFileChange(new File(['d'], 'd.png', { type: 'image/png' }));
      for (const good of ['/ofertas', 'https://example.com/x', 'http://example.com']) {
        ref(component).form.setValue({ ...validValues, linkUrl: good });
        expect(submit()?.values.linkUrl).toBe(good);
      }
    });

    it('muestra el aviso de dimensiones recomendadas', () => {
      const text = fixture.nativeElement.textContent as string;
      expect(text).toContain('2880 × 1030 px');
      expect(text).toContain('1440 × 810 px');
      expect(text).toContain('zona segura');
    });

    it('hasUnsavedChanges refleja dirty y archivos seleccionados', () => {
      expect(component.hasUnsavedChanges()).toBe(false);
      ref(component).form.setValue(validValues);
      ref(component).form.markAsDirty();
      expect(component.hasUnsavedChanges()).toBe(true);
    });
  });

  describe('modo edit', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('isCreate', false);
      fixture.componentRef.setInput('banner', makeBanner());
      fixture.detectChanges();
    });

    it('parchea el formulario con los valores del banner', () => {
      const form = (
        component as unknown as {
          form: { controls: Record<string, { value: unknown }> };
        }
      ).form;
      expect(form.controls['name'].value).toBe('Banner inicio');
      expect(form.controls['altTextEn'].value).toBe('Alt EN');
      expect(form.controls['linkUrl'].value).toBe('/ofertas');
      expect(form.controls['startDate'].value).toBe('2026-01-15');
      expect(form.controls['endDate'].value).toBe('');
      expect(form.controls['isActive'].value).toBe(true);
    });

    it('no exige imagen de escritorio nueva (ya existe)', () => {
      ref(component).form.setValue(validValues);
      const emitted = submit();
      expect(emitted?.desktopFile).toBeNull();
      expect(emitted?.values.name).toBe('Banner inicio');
    });

    it('también muestra el aviso de dimensiones en edición', () => {
      const text = fixture.nativeElement.textContent as string;
      expect(text).toContain('2880 × 1030 px');
      expect(text).toContain('1440 × 810 px');
    });
  });
});
