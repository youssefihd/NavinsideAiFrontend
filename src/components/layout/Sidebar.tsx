// FILE: src/components/layout/Sidebar.tsx
import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';
import SupportPopup from "@/components/support/SupportPopup";

import {
  Package,
  Users,
  Box,
  DollarSign,
  Home,           // <-- added
} from 'lucide-react';
import { Mail, CheckCheck } from 'lucide-react';

interface SidebarLinkProps {
  to: string;
  icon: React.ElementType;
  title: string;
  isCollapsed: boolean;
}

const SidebarLink = ({ to, icon: Icon, title, isCollapsed }: SidebarLinkProps) => {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-all',
          isActive
            ? 'bg-logistics-600 text-white'
            : 'text-muted-foreground hover:bg-logistics-50 hover:text-foreground'
        )
      }
    >
      <Icon size={20} />
      <span
        className={cn(
          'transition-opacity',
          isCollapsed ? 'opacity-0 hidden' : 'opacity-100'
        )}
      >
        {title}
      </span>
    </NavLink>
  );
};

export function Sidebar({ collapsed }: { collapsed?: boolean }) {
  const [isCollapsed, setIsCollapsed] = useState(true);

  const sidebarLinks = [
    { to: '/', title: 'Overview', icon: Home },           // <-- added (top)
    { to: '/loads', title: 'Loads', icon: Box },
    { to: '/partners', title: 'Partners', icon: Users },
    // {/*{ to: '/equipments', title: 'Equipments', icon: Package },*/}
    { to: '/users', title: 'Users', icon: Users },
    // {/*{ to: '/emails', title: 'Emails', icon: Mail },*/}
    { to: '/accounting', title: 'Accounting', icon: DollarSign },
    // {/*{ to: '/check', title: 'Check List', icon: CheckCheck },*/}
  ];

  return (
    <aside
      className={cn(
        'h-screen fixed left-0 top-0 z-30 flex flex-col border-r bg-white transition-all duration-300 ease-in-out',
        isCollapsed ? 'w-[80px]' : 'w-[280px]'
      )}
      onMouseEnter={() => setIsCollapsed(false)}
      onMouseLeave={() => setIsCollapsed(true)}
    >
      <div className="flex h-14 w-auto items-center border-b px-3 py-4">
        <Link
          to="/"
          className="flex items-center w-full justify-center overflow-hidden"
        >
          <img
            src="/navinside.jpg"
            alt="NavInside"
            className="h-11 w-auto transition-all duration-300"
          />
        </Link>
      </div>

      <div className="flex-1 overflow-auto py-2 px-3">
        <nav className="grid gap-1 px-2 group-[[data-collapsed=true]]:justify-center">
          {sidebarLinks.map((link) => (
            <SidebarLink
              key={link.to}
              to={link.to}
              icon={link.icon}
              title={link.title}
              isCollapsed={isCollapsed}
            />
          ))}
        </nav>
      </div>
       <div className="border-t p-2">
        <SupportPopup sidebarCollapsed={isCollapsed} />
      </div>
    </aside>
  );
}
