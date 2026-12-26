import type { ReactNode } from 'react';
import { AccountMenu } from './AccountMenu';
import { ThemeToggle } from './ThemeToggle';
import { Wordmark } from './Wordmark';

export const TopBar = ({ children, actions, className = '' }: { children?: ReactNode; actions?: ReactNode; className?: string }) => (
  <header className={`topbar ${className}`}>
    <Wordmark />
    {children}
    <div className="tools">
      <div>
        {actions}
        <ThemeToggle />
        <AccountMenu />
      </div>
    </div>
  </header>
);
