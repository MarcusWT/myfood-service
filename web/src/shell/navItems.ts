import { ChefHat, LayoutDashboard, Package, ShoppingCart, TriangleAlert } from 'lucide-react';

export const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/inventory', label: 'Inventory', icon: Package, end: false },
  { to: '/alerts', label: 'Alerts', icon: TriangleAlert, end: false },
  { to: '/shopping', label: 'Shopping', icon: ShoppingCart, end: false },
  { to: '/recipes', label: 'Recipes', icon: ChefHat, end: false },
];
