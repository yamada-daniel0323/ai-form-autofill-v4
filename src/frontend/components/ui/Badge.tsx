
import React from 'react';
import { cn } from '../../utils/cn';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
    variant?: 'default' | 'secondary' | 'outline' | 'success' | 'warning' | 'destructive';
}

export const Badge = ({ className, variant = 'default', ...props }: BadgeProps) => {
    const variants = {
        default: "bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)] border-transparent",
        secondary: "bg-slate-100 text-slate-900 hover:bg-slate-200 border-transparent",
        outline: "text-slate-900 border-slate-200",
        success: "bg-emerald-500 text-white hover:bg-emerald-600 border-transparent shadow-sm shadow-emerald-500/20",
        warning: "bg-amber-500 text-white hover:bg-amber-600 border-transparent shadow-sm shadow-amber-500/20",
        destructive: "bg-red-500 text-white hover:bg-red-600 border-transparent shadow-sm shadow-red-500/20",
    };

    return (
        <span
            className={cn(
                "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2",
                variants[variant],
                className
            )}
            {...props}
        />
    );
};
