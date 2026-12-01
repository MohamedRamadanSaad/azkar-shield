/**
 * On the web (the screen gallery) there is no native pager: MushafView pages
 * with a horizontal list instead. The phone uses BookPager.native.tsx.
 */
import type { ReactNode } from 'react';

export interface BookPagerProps {
  readonly page: number;
  readonly count: number;
  readonly renderPage: (n: number) => ReactNode;
  readonly onPage: (n: number) => void;
  readonly goTo?: { readonly page: number; readonly at: number } | null;
}

export const BookPager: ((p: BookPagerProps) => ReactNode) | null = null;
