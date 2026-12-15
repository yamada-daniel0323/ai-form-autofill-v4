
import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, Send, Settings } from 'lucide-react';
import { cn } from '../utils/cn';

interface LayoutProps {
    children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
    const location = useLocation();

    const navItems = [
        { path: '/', label: '設定', icon: Settings },
        { path: '/submission', label: '実行', icon: Send },
        { path: '/results', label: '結果一覧', icon: LayoutDashboard },
    ];

    return (
        <div className="min-h-screen bg-[var(--color-background)] font-sans text-slate-900">
            {/* Header */}
            <header className="sticky top-0 z-40 w-full border-b border-[var(--color-border)] bg-white/80 backdrop-blur-md shadow-sm">
                <div className="container mx-auto flex h-16 items-center justify-between px-4 sm:px-8">
                    <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-orange-400 to-orange-600 text-white shadow-lg shadow-orange-500/30">
                            <Send className="h-4 w-4" />
                        </div>
                        <span className="text-lg font-bold tracking-tight text-slate-800">
                            AutoFrom <span className="text-[var(--color-primary)]">.AI</span>
                        </span>
                    </div>

                    <nav className="hidden md:flex items-center space-x-1">
                        {navItems.map((item) => {
                            const Icon = item.icon;
                            const isActive = location.pathname === item.path;
                            return (
                                <Link
                                    key={item.path}
                                    to={item.path}
                                    className={cn(
                                        "group flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-all duration-200",
                                        isActive
                                            ? "bg-orange-50 text-orange-700 shadow-sm ring-1 ring-orange-200"
                                            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                                    )}
                                >
                                    <Icon className={cn("h-4 w-4", isActive ? "text-orange-600" : "text-slate-400 group-hover:text-slate-600")} />
                                    {item.label}
                                </Link>
                            );
                        })}
                    </nav>

                    {/* Mobile Menu Button - Placeholder for responsiveness */}
                    <button className="md:hidden p-2 text-slate-500">
                        <span className="sr-only">Open menu</span>
                        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                        </svg>
                    </button>
                </div>
            </header>

            {/* Main Content */}
            <main className="container mx-auto px-4 py-8 sm:px-8 max-w-6xl animate-in fade-in slide-in-from-bottom-4 duration-500">
                {children}
            </main>

            {/* Footer */}
            <footer className="border-t border-slate-200 bg-white py-6">
                <div className="container mx-auto px-4 text-center text-sm text-slate-500">
                    <p>© 2026 AutoFrom AI. All rights reserved.</p>
                </div>
            </footer>
        </div>
    );
};
