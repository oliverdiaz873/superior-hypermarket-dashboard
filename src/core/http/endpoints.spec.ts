import { API_ENDPOINTS } from './endpoints';

describe('API_ENDPOINTS', () => {
  it('refleja las rutas base del backend Express', () => {
    expect(API_ENDPOINTS).toEqual({
      auth: '/auth',
      users: '/users',
      products: '/products',
      adminProducts: '/admin/products',
      categories: '/categories',
      brands: '/brands',
      inventory: '/inventory',
      inventoryMovements: '/inventory-movements',
      offers: '/offers',
      adminOffers: '/admin/offers',
      adminBanners: '/admin/banners',
      orders: '/orders',
      adminOrders: '/admin/orders',
      adminContact: '/admin/contact',
      customers: '/admin/customers',
      contacts: '/contact',
      stats: '/admin/stats',
      auditLogs: '/admin/audit-logs',
      adminSearch: '/admin/search',
      adminUploadsPresigned: '/admin/uploads/presigned',
    });
  });

  it('ningún endpoint termina con barra', () => {
    for (const endpoint of Object.values(API_ENDPOINTS)) {
      expect(endpoint.endsWith('/')).toBe(false);
    }
  });
});
