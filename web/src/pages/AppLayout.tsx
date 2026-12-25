import { Link, NavLink } from 'react-router-dom';
import { LogOut, Plus, User } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { AddItemProvider } from '@/shell/AddItemProvider';
import { MAIN_CONTENT_ID } from '@/shell/constants';
import { NAV_ITEMS } from '@/shell/navItems';
import { OfflineBanner } from '@/shell/OfflineBanner';
import { RouteOutlet } from '@/shell/RouteOutlet';
import { TabBar } from '@/shell/TabBar';
import { ThemeMenuItems } from '@/shell/ThemeToggle';
import { useAddItem } from '@/shell/useAddItem';

function NavLinks() {
  return (
    <>
      {NAV_ITEMS.map(({ to, label, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            cn(
              'rounded-md px-3 py-1.5 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground',
              isActive ? 'bg-accent text-accent-foreground' : 'text-muted-foreground',
            )
          }
        >
          {label}
        </NavLink>
      ))}
    </>
  );
}

/** One control for both layouts: floating above the tab bar on mobile, in the header from `md`. */
function AddItemButton() {
  const addItem = useAddItem();
  return (
    <Button
      data-slot="add-item"
      className="fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[calc(var(--tab-bar-h)+1rem)] size-14 rounded-full shadow-lg md:static md:h-8 md:w-auto md:rounded-lg md:shadow-none"
      onClick={addItem}
    >
      <Plus aria-hidden="true" className="max-md:size-6" />
      <span className="max-md:sr-only">Add item</span>
    </Button>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" aria-label="Account menu" />}
      >
        <User aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            Signed in as
            <span className="block truncate text-sm font-medium text-foreground">
              {user?.email}
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <ThemeMenuItems />
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={logout}>
          <LogOut aria-hidden="true" />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppLayout() {
  return (
    <AddItemProvider>
      <a
        href={`#${MAIN_CONTENT_ID}`}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:ring-2 focus:ring-ring"
      >
        Skip to content
      </a>
      <OfflineBanner />
      {/* No backdrop blur on mobile: it would trap the fixed Add button inside the header. */}
      <header className="sticky top-0 z-40 border-b bg-background md:bg-background/80 md:backdrop-blur print:hidden">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-2 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]">
          <Link to="/" className="mr-2 rounded-md">
            <Logo size="sm" />
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            <NavLinks />
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <AddItemButton />
            <UserMenu />
          </div>
        </div>
      </header>
      <main
        id={MAIN_CONTENT_ID}
        tabIndex={-1}
        className="mx-auto w-full max-w-5xl space-y-4 py-4 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] outline-none"
      >
        <RouteOutlet />
      </main>
      <TabBar />
    </AddItemProvider>
  );
}
