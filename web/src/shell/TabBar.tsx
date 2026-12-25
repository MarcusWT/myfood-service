import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { NAV_ITEMS } from './navItems';

export function TabBar() {
  return (
    <nav
      aria-label="Tabs"
      data-slot="tab-bar"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-card pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] md:hidden print:hidden"
    >
      {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            cn(
              'group/tab flex h-14 min-w-0 flex-col items-center justify-center gap-0.5 text-[0.6875rem] outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset',
              isActive ? 'font-semibold text-foreground' : 'text-muted-foreground',
            )
          }
        >
          <span className="rounded-full px-3 py-0.5 group-aria-[current=page]/tab:bg-accent group-aria-[current=page]/tab:text-accent-foreground">
            <Icon aria-hidden="true" className="size-5" />
          </span>
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
