import { ArrowRight, ExternalLink, Phone, Search } from 'lucide-react';
import { daysSince, formatCurrency, formatDateBR, getStallTier } from '../lib/formatters';
import type { ActiveRoute, LegalCase, LegalTask, Movement } from '../types/legal';

interface OverviewViewProps {
  cases: LegalCase[];
  movements: Movement[];
  tasks: LegalTask[];
  onOpenSync: () => void;
  onLoadExample: () => Promise<void>;
  onNavigate: (route: ActiveRoute) => void;
  onSelectCase: (c: LegalCase) => void;
}

export function OverviewView({
  cases,
  movements,
  tasks,
  onOpenSync,
  onLoadExample,
  onNavigate,
  onSelectCase,
}: OverviewViewProps) {
  const activeCases = cases.filter((c) => c.status !== 'Finalizado');
  const stalledCases = activeCases
    .map((c) => ({ legalCase: c, days: daysSince(c.lastMovementDate) }))
    .filter((item) => item.days >= 50)
    .sort((a, b) => b.days - a.days);
  const unnotifiedMovements = movements.filter((m) => !m.clientNotified);
  const pendingTasks = tasks
    .filter((t) => !t.completed)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const totalValue = activeCases.reduce((acc, c) => acc + (c.claimValue || 0), 0);

  const byStateMap = new Map<string, number>();
  activeCases.forEach((c) => byStateMap.set(c.uf, (byStateMap.get(c.uf) || 0) + 1));
  const stateBreakdown = Array.from(byStateMap.entries()).sort((a, b) => b[1] - a[1]);

  if (cases.length === 0) {
    return (
      <div className="bg-white border border-slate-200 p-10 max-w-2xl">
        <p className="text-xs font-medium text-[#9A6B2F] mb-2">Primeiro acesso</p>
        <h2 className="font-display text-3xl font-semibold text-[#0F172A] leading-tight">
          Comece buscando os processos pela sua OAB.
        </h2>
        <p className="mt-3 text-sm text-slate-600 leading-relaxed">
          O Pauta consulta diretamente o Diário de Justiça Eletrônico Nacional (DJEN / CNJ), separa
          cada processo por estado com os dados do tribunal e prepara o controle de prazos, ligações
          de cobrança e comunicação com os clientes.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onOpenSync}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>Consultar minha OAB no CNJ</span>
          </button>
          <button
            type="button"
            onClick={onLoadExample}
            className="px-5 py-2.5 text-sm font-medium text-[#1E3A5F] border border-[#1E3A5F] hover:bg-[#F0F4F8] transition-colors cursor-pointer"
          >
            Carregar carteira de exemplo
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs text-slate-500">Processos ativos</p>
          <p className="font-display text-3xl font-semibold text-[#0F172A] tabular-nums mt-2">
            {activeCases.length}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {stateBreakdown.length} estado(s) · {cases.length - activeCases.length} finalizado(s)
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('stalled')}
          className="p-5 text-left hover:bg-[#FEF2F2]/40 transition-colors cursor-pointer"
        >
          <p className="text-xs text-slate-500">Parados há +50 dias</p>
          <p className={`font-display text-3xl font-semibold tabular-nums mt-2 ${stalledCases.length > 0 ? 'text-[#B91C1C]' : 'text-[#0F172A]'}`}>
            {stalledCases.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {stalledCases.length > 0 ? 'Requer contato com gabinete' : 'Carteira dentro do ritmo'}
          </p>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('movements')}
          className="p-5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <p className="text-xs text-slate-500">Clientes sem aviso</p>
          <p className="font-display text-3xl font-semibold text-[#0F172A] tabular-nums mt-2">
            {unnotifiedMovements.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Movimentações prontas para resumo IA
          </p>
        </button>
        <div className="p-5">
          <p className="text-xs text-slate-500">Valor em disputa</p>
          <p className="font-display text-2xl sm:text-3xl font-semibold text-[#0F172A] tabular-nums mt-2 truncate">
            {formatCurrency(totalValue)}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {pendingTasks.length} tarefa(s) na secretaria
          </p>
        </div>
      </div>

      {/* Main 2-column priority grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Urgent stalled cases */}
        <section className="lg:col-span-7 bg-white border border-slate-200 flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">Prioridade: parados há mais de 50 dias</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ligue diretamente para a vara ou abra o Balcão Virtual para pedir impulsionamento.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('stalled')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Ver todos</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {stalledCases.length === 0 ? (
            <p className="p-6 text-xs text-slate-500">
              Nenhum processo ativo ultrapassou 50 dias sem movimentação.
            </p>
          ) : (
            <div className="divide-y divide-slate-200">
              {stalledCases.slice(0, 5).map(({ legalCase, days }) => {
                const tier = getStallTier(days);
                return (
                  <div
                    key={legalCase.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectCase(legalCase)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-x-2 text-xs">
                        <span className="font-mono font-semibold text-[#0F172A]">{legalCase.cnjNumber}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-slate-600">{legalCase.tribunal} ({legalCase.uf})</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="font-mono font-semibold text-[#B91C1C]">
                          {days}d ({tier.label})
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1 truncate">
                        {legalCase.clientName} — {legalCase.courtUnit}
                      </p>
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      {legalCase.courtPhone && (
                        <a
                          href={`tel:${legalCase.courtPhone.replace(/[^\d+]/g, '')}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono text-[#1E3A5F] border border-slate-300 hover:bg-slate-100 whitespace-nowrap"
                        >
                          <Phone className="w-3 h-3" />
                          <span>{legalCase.courtPhone}</span>
                        </a>
                      )}
                      <a
                        href={legalCase.balcaoUrl || legalCase.portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Abrir Balcão Virtual"
                        className="p-1.5 text-slate-600 border border-slate-300 hover:bg-slate-100"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Deadlines & state breakdown */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#0F172A]">Próximas ações da secretaria</h2>
              <button
                type="button"
                onClick={() => onNavigate('secretary')}
                className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap cursor-pointer"
              >
                Abrir secretaria
              </button>
            </div>
            {pendingTasks.length === 0 ? (
              <p className="p-5 text-xs text-slate-500">Nenhuma tarefa pendente registrada.</p>
            ) : (
              <div className="divide-y divide-slate-200">
                {pendingTasks.slice(0, 4).map((t) => (
                  <div key={t.id} className="px-5 py-3 flex items-start justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-[#0F172A] truncate">{t.title}</p>
                      <p className="text-slate-500 mt-0.5 font-mono">
                        {t.category} · {t.cnjNumber || 'Geral'}
                      </p>
                    </div>
                    <span className={`font-mono shrink-0 ${t.priority === 'Alta' ? 'text-[#B91C1C] font-semibold' : 'text-slate-500'}`}>
                      {formatDateBR(t.dueDate)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white border border-slate-200">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#0F172A]">Carteira por estado</h2>
              <button
                type="button"
                onClick={() => onNavigate('cases')}
                className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap cursor-pointer"
              >
                Filtrar por UF
              </button>
            </div>
            <div className="p-5 space-y-2.5">
              {stateBreakdown.slice(0, 6).map(([uf, count]) => {
                const pct = activeCases.length ? Math.round((count / activeCases.length) * 100) : 0;
                return (
                  <div key={uf} className="flex items-center gap-3 text-xs">
                    <span className="font-mono font-semibold text-[#0F172A] w-7">{uf}</span>
                    <div className="flex-1 h-2 bg-slate-100 overflow-hidden">
                      <div className="h-full bg-[#1E3A5F]" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="font-mono text-slate-600 w-16 text-right tabular-nums">
                      {count} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
