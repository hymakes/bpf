import type { ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
} from '@/components/ui/navigation-menu'

const links = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/map', label: 'Account map' },
  { to: '/retirement', label: 'Retirement planner' },
  { to: '/setup', label: 'Setup' },
]

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b-2 border-border bg-secondary-background">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3 md:px-8">
          <Link to="/" className="font-heading text-lg whitespace-nowrap">
            Blueprint PF
          </Link>
          <NavigationMenu aria-label="Main" className="max-w-full flex-1">
            <NavigationMenuList className="flex-wrap justify-start">
              {links.map((link) => (
                <NavigationMenuItem key={link.to}>
                  <NavigationMenuLink
                    render={<NavLink to={link.to} />}
                    active={pathname === link.to}
                  >
                    {link.label}
                  </NavigationMenuLink>
                </NavigationMenuItem>
              ))}
            </NavigationMenuList>
          </NavigationMenu>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8 md:py-10">
        {children}
      </main>
    </div>
  )
}
