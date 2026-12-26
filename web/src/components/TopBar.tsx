import type { ReactNode } from 'react';
import { AccountMenu } from './AccountMenu';
import { ThemeToggle } from './ThemeToggle';
import { Wordmark } from './Wordmark';

export const TopBar = ({ children, className = '' }: { children?: ReactNode; className?: string }) => (
  <header className={`topbar ${className}`}>
    <Wordmark />
    {children}
    <div className="tools">
      <div>
        <ThemeToggle />
        <AccountMenu />
      </div>
    </div>
  </header>
);
