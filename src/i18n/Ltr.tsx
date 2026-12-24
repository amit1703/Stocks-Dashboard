import type { JSX, ReactNode } from 'react';

/** A figure or a Latin name on its own. In a right-to-left page, -$1.2B would otherwise show as $1.2B-. */
export const Ltr = ({ children, className }: { children: ReactNode; className?: string }): JSX.Element => <bdi dir="ltr" className={className}>{children}</bdi>;
