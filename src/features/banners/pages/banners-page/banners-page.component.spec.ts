import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';

import { BannersPageComponent } from './banners-page.component';
import type { Banner } from '../../models/banner.model';
import type { TableActionEvent } from '@shared/models/table.model';

const banner: Banner = {
  id: 'b1',
  name: 'Banner inicio',
  imageDesktopKey: 'banners/b1/d.webp',
  altText: 'Alt ES',
  linkUrl: '/ofertas',
  position: 0,
  isActive: true,
  imageDesktopUrl: 'https://cdn.example.com/d.webp',
  imageMobileUrl: null,
};

describe('BannersPageComponent', () => {
  beforeEach(async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [NoopAnimationsModule, BannersPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('muestra el encabezado y dispara la carga inicial', () => {
    const fixture = TestBed.createComponent(BannersPageComponent);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Banners');
    expect(fixture.componentInstance['store'].hasLoaded()).toBe(false);
  });

  it('onAction edit navega a la ruta de edición', () => {
    const navigate = jest.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(BannersPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.onAction({ actionId: 'edit', row: banner } as TableActionEvent<Banner>);
    expect(navigate).toHaveBeenCalledWith(['/banners', 'b1', 'edit']);
  });

  it('onAction move-up delega en store.move', () => {
    const fixture = TestBed.createComponent(BannersPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const spy = jest.spyOn(component['store'], 'move');
    component.onAction({ actionId: 'move-up', row: banner } as TableActionEvent<Banner>);
    expect(spy).toHaveBeenCalledWith('b1', 'up');
  });

  it('onAction toggle delega en store.toggleActive', () => {
    const fixture = TestBed.createComponent(BannersPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const spy = jest.spyOn(component['store'], 'toggleActive');
    component.onAction({ actionId: 'toggle', row: banner } as TableActionEvent<Banner>);
    expect(spy).toHaveBeenCalledWith(banner);
  });

  it('onAction delete abre el diálogo de confirmación', () => {
    const fixture = TestBed.createComponent(BannersPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const spy = jest.spyOn(component as never, 'confirmDelete');
    component.onAction({ actionId: 'delete', row: banner } as TableActionEvent<Banner>);
    expect(spy).toHaveBeenCalledWith(banner);
  });

  it('retry vuelve a cargar el store', () => {
    const fixture = TestBed.createComponent(BannersPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const spy = jest.spyOn(component['store'], 'load');
    component.retry();
    expect(spy).toHaveBeenCalled();
  });
});
