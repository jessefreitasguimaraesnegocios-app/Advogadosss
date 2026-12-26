import {
  Activity,
  BarChart3,
  Briefcase,
  Building2,
  ClipboardList,
  ClockAlert,
  FileText,
  LayoutDashboard,
  LogOut,
  Scale,
  Users,
  X,
} from 'lucide-react';
import type { ActiveRoute } from '../types/legal';

interface SidebarProps {
  activeRoute: ActiveRoute;
  onSelect: (route: ActiveRoute) => void;
  userEmail: string;
  firmName: string;
  counts: {
    cases: number;
    stalled: number;
    unnotified: number;
    pendingTasks: number;
  };
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  id: ActiveRoute;
  label: string;
  icon: typeof LayoutDashboard;
  group: 'Operação' | 'Relacionamento' | 'Inteligência';
  countKey?: 'cases' | 'stalled' | 'unnotified' | 'pendingTasks';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Visão Geral', icon: LayoutDashboard, group: 'Operação' },
  { id: 'cases', label: 'Processos', icon: Briefcase, group: 'Operação', countKey: 'cases' },
  { id: 'stalled', label: 'Parados +50d', icon: ClockAlert, group: 'Operação', countKey: 'stalled' },
  { id: 'movements', label: 'Movimentações', icon: Activity, group: 'Operação', countKey: 'unnotified' },
  { id: 'secretary', label: 'Secretaria', icon: ClipboardList, group: 'Operação', countKey: 'pendingTasks' },
  { id: 'clients', label: 'Clientes', icon: Users, group: 'Relacionamento' },
  { id: 'lawyers', label: 'Advogados', icon: Scale, group: 'Relacionamento' },
  { id: 'tribunals', label: 'Tribunais', icon: Building2, group: 'Relacionamento' },
  { id: 'ai-studio', label: 'Peças com IA', icon: FileText, group: 'Inteligência' },
  { id: 'analytics', label: 'Relatórios', icon: BarChart3, group: 'Inteligência' },
];

export function Sidebar({
  activeRoute,
  onSelect,
  userEmail,
  firmName,
  counts,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const groups: NavItem['group'][] = ['Operação', 'Relacionamento', 'Inteligência'];

  const content = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-[248px]">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelect('overview');
            onCloseMobile();
          }}
          className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] whitespace-nowrap cursor-pointer"
        >
          Pauta
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fechar menu"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {groups.map((group) => (
          <div key={group}>
            <p className="px-3 mb-2 text-[11px] font-medium text-slate-400 tracking-wide">
              {group}
            </p>
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                const Icon = item.icon;
                const active = activeRoute === item.id;
                const count = item.countKey ? counts[item.countKey] : 0;
                const isUrgentCount = item.id === 'stalled' && count > 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelect(item.id);
                      onCloseMobile();
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-[13.5px] transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#1E3A5F] text-white font-medium'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-[#0F172A]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.countKey && count > 0 && (
                      <span
                        className={`text-xs font-mono tabular-nums ml-2 ${
                          active
                            ? 'text-white/85'
                            : isUrgentCount
                              ? 'text-[#B91C1C] font-semibold'
                              : 'text-slate-400'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-200 shrink-0">
        <p className="text-xs font-medium text-[#0F172A] truncate">{firmName}</p>
        <p className="text-[11px] text-slate-500 truncate mt-0.5">{userEmail}</p>
        <button
          type="button"
          onClick={onSignOut}
          className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-[#0F172A] transition-colors cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sair</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
