import React, { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  Headphones,
  BarChart3,
  BellRing,
  ShieldCheck,
  ShieldAlert,
  Receipt,
  FileText,
  Smartphone,
  ScrollText,
  X,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { UserAvatar } from '../common/UserAvatar'
import { cn } from '../../lib/utils'
import { fetchAdminUnreadCount } from '../../lib/supportApi'

interface SidebarProps {
  isOpen: boolean
  onClose: () => void
  collapsed?: boolean
  onToggleCollapse?: () => void
}

interface NavItem {
  to: string
  label: string
  icon: React.FC<{ className?: string }>
  exact?: boolean
  badge?: number
}

interface NavGroup {
  title: string
  items: NavItem[]
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose,
  collapsed = false,
  onToggleCollapse,
}) => {
  const { user, hasPermission, logout } = useAuth()
  const logoUrl = `${import.meta.env.BASE_URL}logo.png`
  const [supportUnread, setSupportUnread] = useState(0)

  const canOverview = hasPermission('overview.view')
  const canUsers = hasPermission('users.view')
  const canSupport = hasPermission('support.chat') || user?.is_super_admin
  const canAnalytics =
    hasPermission('categories.analytics') ||
    hasPermission('devices.analytics') ||
    hasPermission('deletions.analytics')
  const canBroadcast = hasPermission('broadcast.send')
  const canTerms = hasPermission('terms.manage')
  const canAppUpdate = hasPermission('app_update.manage') || user?.is_super_admin
  const isSuperAdmin = user?.is_super_admin ?? false

  useEffect(() => {
    if (!canSupport) return
    const checkUnread = async () => {
      const count = await fetchAdminUnreadCount()
      setSupportUnread(count)
    }
    checkUnread()
    const timer = setInterval(checkUnread, 20000)
    return () => clearInterval(timer)
  }, [canSupport])

  const navGroups: NavGroup[] = [
    {
      title: 'Asosiy',
      items: [
        ...(canOverview
          ? [{ to: '/', label: 'Boshqaruv', icon: LayoutDashboard, exact: true }]
          : []),
        ...(canAnalytics
          ? [{ to: '/analytics', label: 'Analitika', icon: BarChart3 }]
          : []),
      ],
    },
    {
      title: 'Mijozlar va Aloqa',
      items: [
        ...(canUsers
          ? [{ to: '/users', label: 'Foydalanuvchilar', icon: Users }]
          : []),
        ...(canUsers || canOverview || isSuperAdmin
          ? [{ to: '/receipts', label: 'Soliq OFD Cheklari', icon: Receipt }]
          : []),
        ...(canSupport
          ? [
              {
                to: '/support',
                label: 'Murojaatlar',
                icon: Headphones,
                badge: supportUnread,
              },
            ]
          : []),
        ...(canBroadcast
          ? [{ to: '/notifications', label: 'Xabarnomalar', icon: BellRing }]
          : []),
      ],
    },
    {
      title: 'Tizim va Xavfsizlik',
      items: [
        ...(isSuperAdmin
          ? [
              {
                to: '/protected-users',
                label: 'Himoyalangan hisoblar',
                icon: ShieldAlert,
              },
              {
                to: '/admins',
                label: 'Adminlar va rollar',
                icon: ShieldCheck,
              },
              {
                to: '/audit-logs',
                label: 'Adminlar harakati',
                icon: ScrollText,
              },
            ]
          : []),
        ...(canTerms
          ? [{ to: '/terms', label: 'Foydalanish shartlari', icon: FileText }]
          : []),
        ...(canAppUpdate
          ? [{ to: '/app-update', label: 'Ilova yangilanishi', icon: Smartphone }]
          : []),
      ],
    },
  ].filter(group => group.items.length > 0)

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex shrink-0 flex-col border-r border-sidebar-border bg-sidebar-bg text-sidebar-text transition-all duration-200 ease-in-out lg:static lg:h-full lg:translate-x-0',
          collapsed ? 'lg:w-[76px] w-64' : 'w-64',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand header */}
        <div
          className={cn(
            'flex h-16 items-center border-b border-sidebar-border',
            collapsed ? 'justify-between px-4 lg:justify-center lg:px-2' : 'justify-between px-4'
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={logoUrl}
              alt="Finora"
              className="h-9 w-9 shrink-0 rounded-xl border border-white/10 object-cover"
            />
            <div className={cn('min-w-0', collapsed && 'lg:hidden')}>
              <div className="flex items-center gap-1.5">
                <span className="text-base font-bold tracking-tight text-white">
                  Finora
                </span>
                <span className="rounded-md bg-lime/15 px-1.5 py-0.5 text-[11px] font-bold text-lime">
                  ADMIN
                </span>
              </div>
              <p className="truncate text-[12px] text-sidebar-text">Boshqaruv markazi</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-sidebar-text hover:bg-sidebar-active hover:text-white lg:hidden"
            aria-label="Menyuni yopish"
          >
            <X className="h-5 w-5" />
          </button>

          {onToggleCollapse && !collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Menyuni yig'ish"
              className="hidden rounded-lg p-1.5 text-sidebar-text transition-colors hover:bg-sidebar-active hover:text-white lg:inline-flex"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Navigation list */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {navGroups.map(group => (
            <div key={group.title} className="space-y-1">
              <div
                className={cn(
                  'px-3 pb-1 text-[12px] font-medium text-sidebar-text/80',
                  collapsed && 'lg:hidden'
                )}
              >
                {group.title}
              </div>
              {group.items.map(item => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.exact}
                    onClick={onClose}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-lime',
                        collapsed && 'lg:justify-center lg:px-0',
                        isActive
                          ? 'bg-sidebar-active text-white'
                          : 'text-sidebar-text hover:bg-sidebar-active/60 hover:text-white'
                      )
                    }
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0 group-aria-[current=page]:text-lime" />
                    <span className={cn('flex-1 truncate', collapsed && 'lg:hidden')}>
                      {item.label}
                    </span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span
                        className={cn(
                          'rounded-full bg-rose-500 px-1.5 py-0.5 text-[11px] font-black leading-none text-white shadow-xs',
                          collapsed && 'lg:absolute lg:right-1.5 lg:top-1.5 lg:px-1 lg:text-[10px]'
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                )
              })}
            </div>
          ))}
        </nav>

        {/* Expand button when collapsed */}
        {onToggleCollapse && collapsed && (
          <div className="hidden justify-center border-t border-sidebar-border py-2.5 lg:flex">
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Menyuni kengaytirish"
              className="rounded-xl p-2 text-sidebar-text transition-colors hover:bg-sidebar-active hover:text-white"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* User preview footer */}
        {user && (
          <div className="border-t border-sidebar-border p-3 space-y-2">
            <div
              className={cn(
                'flex items-center gap-3 rounded-xl p-2',
                collapsed && 'lg:justify-center lg:p-1.5'
              )}
            >
              <UserAvatar
                src={user.avatar_url}
                name={user.full_name}
                email={user.email}
                size="md"
                className="border-white/10 bg-sidebar-active text-lime dark:bg-sidebar-active dark:text-lime"
              />
              <div className={cn('min-w-0 flex-1', collapsed && 'lg:hidden')}>
                <p
                  className="truncate text-xs font-semibold text-white"
                  title={user.full_name || 'Admin'}
                >
                  {user.full_name || 'Admin'}
                </p>
                <p
                  className="truncate text-[12px] text-sidebar-text"
                  title={user.email}
                >
                  {user.email}
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                onClose()
                logout()
              }}
              title="Tizimdan chiqish"
              className={cn(
                'flex w-full items-center justify-center gap-2 rounded-xl border border-sidebar-border px-3 py-2 text-xs font-medium text-sidebar-text transition-colors hover:bg-sidebar-active hover:text-white',
                collapsed && 'lg:px-0'
              )}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span className={cn(collapsed && 'lg:hidden')}>Chiqish</span>
            </button>
          </div>
        )}
      </aside>
    </>
  )
}
