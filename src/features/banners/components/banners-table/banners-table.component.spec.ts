import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

import { BannersTableComponent } from './banners-table.component';
import type { Banner } from '../../models/banner.model';
import type { TableActionEvent } from '@shared/models/table.model';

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
    imageDesktopUrl: 'https://cdn.example.com/d.webp',
    imageMobileUrl: 'https://cdn.example.com/m.webp',
    ...overrides,
  };
}

describe('BannersTableComponent', () => {
  let fixture: ComponentFixture<BannersTableComponent>;
  let component: BannersTableComponent;

  const first = makeBanner({ id: 'b1', position: 0 });
  const second = makeBanner({ id: 'b2', position: 1, name: 'Banner dos' });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NoopAnimationsModule, BannersTableComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(BannersTableComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('items', [first, second]);
    fixture.componentRef.setInput('allItems', [first, second]);
    fixture.detectChanges();
  });

  it('renderiza nombre, posición y estado de publicación', () => {
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Banner inicio');
    expect(text).toContain('Banner dos');
    expect(text).toContain('Activo');
  });

  it('la columna de estado usa la precedencia de publicación', () => {
    const statusColumn = component['columns'].find((c) => c.key === 'estado');
    expect(statusColumn?.badge?.(first)).toEqual({ label: 'Activo', tone: 'ok' });
    expect(statusColumn?.badge?.(makeBanner({ isActive: false }))).toEqual({
      label: 'Inactivo',
      tone: 'low',
    });
    expect(statusColumn?.badge?.(makeBanner({ startDate: '2999-01-01T00:00:00.000Z' }))).toEqual({
      label: 'Programado',
      tone: 'info',
    });
    expect(statusColumn?.badge?.(makeBanner({ endDate: '2000-01-01T00:00:00.000Z' }))).toEqual({
      label: 'Expirado',
      tone: 'out',
    });
  });

  it('las acciones de movimiento se deshabilitan en los extremos y al reordenar', () => {
    const moveUp = component['actions'].find((a) => a.id === 'move-up');
    const moveDown = component['actions'].find((a) => a.id === 'move-down');

    expect(moveUp?.disabled?.(first)).toBe(true);
    expect(moveUp?.disabled?.(second)).toBe(false);
    expect(moveDown?.disabled?.(second)).toBe(true);
    expect(moveDown?.disabled?.(first)).toBe(false);

    fixture.componentRef.setInput('reordering', true);
    fixture.detectChanges();
    expect(moveUp?.disabled?.(second)).toBe(true);
    expect(moveDown?.disabled?.(first)).toBe(true);
  });

  it('toggle es condicional a isActive', () => {
    const deactivate = component['actions'].find(
      (a) => a.id === 'toggle' && a.label === 'Desactivar',
    );
    const activate = component['actions'].find((a) => a.id === 'toggle' && a.label === 'Activar');

    expect(deactivate?.visible?.(first)).toBe(true);
    expect(activate?.visible?.(first)).toBe(false);
    expect(activate?.visible?.(makeBanner({ isActive: false }))).toBe(true);
  });

  it('reemite actionClicked con la fila seleccionada', () => {
    let emitted: TableActionEvent<Banner> | undefined;
    component.actionClicked.subscribe((e) => (emitted = e));

    component.onAction({ actionId: 'move-up', row: second });
    expect(emitted).toEqual({ actionId: 'move-up', row: second });
  });
});
