import { NavLink } from 'react-router-dom';
import {
  Package,
  ScanBarcode,
  ShoppingCart,
  BarChart3,
  Upload,
  Settings,
} from 'lucide-react';

const navItems = [
  { icon: Package, label: 'Stock', to: '/' },
  { icon: ScanBarcode, label: 'Scanner', to: '/scanner' },
  { icon: ShoppingCart, label: 'Sales', to: '/sales' },
  { icon: BarChart3, label: 'Dashboard', to: '/dashboard' },
  { icon: Upload, label: 'Import', to: '/import' },
  { icon: Settings, label: 'Settings', to: '/settings' },
];

export default function Sidebar() {
  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex fixed top-0 left-0 h-screen w-[220px] flex-col bg-surface border-r border-border z-40">
        <div className="px-5 py-6">
          <h1 className="text-xl font-bold text-accent tracking-wider">StockOS</h1>
        </div>
        <nav className="flex-1 flex flex-col gap-1 px-3">
          {navItems.map(({ icon: Icon, label, to }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                  isActive
                    ? 'bg-accent/10 text-accent'
                    : 'text-text2 hover:text-text hover:bg-surface2'
                }`
              }
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Mobile bottom bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-border z-40 flex items-center justify-around px-2 py-1.5 safe-area-pb">
        {navItems.map(({ icon: Icon, label, to }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-2 py-1.5 text-[10px] transition-colors ${
                isActive
                  ? 'text-accent border-t-2 border-accent -mt-[2px]'
                  : 'text-text3'
              }`
            }
          >
            <Icon size={20} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </>
  );
}
