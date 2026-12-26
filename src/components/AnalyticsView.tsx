import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Loader2, Sparkles } from 'lucide-react';
import { daysSince, downloadCsv, formatCurrency } from '../lib/formatters';
import type { Lawyer, LegalCase, LegalTask, Movement } from '../types/legal';

interface AnalyticsViewProps {
  cases: LegalCase[];
  lawyers: Lawyer[];
  movements: Movement[];
  tasks: LegalTask[];
  onToast: (msg: string) => void;
}

interface PredictionResult {
  successProbability: number;
  estimatedDaysToDecision: number;
  riskLevel: 'Baixo' | 'Moderado' | 'Alto';
  keyStrengths: string[];
  keyRisks: string[];
  recommendedNextStep: string;
  historicalBasis: string;
}

export function AnalyticsView({ cases, lawyers, movements, tasks, onToast }: AnalyticsViewProps) {
  const activeCases = cases.filter((c) => c.status !== 'Finalizado');
  const [predictCaseId, setPredictCaseId] = useState(activeCases[0]?.id || cases[0]?.id || '');
  const [predicting, setPredicting] = useState(false);
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);

  const metrics = useMemo(() => {
    const finalized = cases.filter((c) => c.status === 'Finalizado' || c.outcome !== 'Em Aberto');
    const favorable = finalized.filter((c) =>
      ['Procedente', 'Parcialmente Procedente', 'Acordo'].includes(c.outcome),
    );
    const successRate = finalized.length ? Math.round((favorable.length / finalized.length) * 100) : 0;
    const avgStall = activeCases.length
      ? Math.round(activeCases.reduce((s, c) => s + daysSince(c.lastMovementDate), 0) / activeCases.length)
      : 0;
    const notifiedRate = movements.length
      ? Math.round((movements.filter((m) => m.clientNotified).length / movements.length) * 100)
      : 0;
    const completedTasks = tasks.filter((t) => t.completed).length;

    const ufMap = new Map<string, number>();
    const sysMap = new Map<string, number>();
    cases.forEach((c) => {
      ufMap.set(c.uf, (ufMap.get(c.uf) || 0) + 1);
      sysMap.set(c.system, (sysMap.get(c.system) || 0) + 1);
    });

    const byState = Array.from(ufMap.entries())
      .map(([uf, total]) => ({ uf, total }))
      .sort((a, b) => b.total - a.total);
    const bySystem = Array.from(sysMap.entries())
      .map(([system, total]) => ({ system, total }))
      .sort((a, b) => b.total - a.total);

    const byLawyer = lawyers.map((l) => {
      const lCases = cases.filter((c) => c.lawyerId === l.id);
      const lActive = lCases.filter((c) => c.status !== 'Finalizado');
      const lStalled = lActive.filter((c) => daysSince(c.lastMovementDate) >= 50);
      const lValue = lActive.reduce((s, c) => s + (c.claimValue || 0), 0);
      const lDone = tasks.filter((t) => t.assigneeLawyerId === l.id && t.completed).length;
      return {
        name: l.name,
        oab: `${l.oabNumber}/${l.oabUf}`,
        active: lActive.length,
        finalized: lCases.length - lActive.length,
        stalled: lStalled.length,
        completedTasks: lDone,
        value: lValue,
      };
    });

    return {
      finalizedCount: finalized.length,
      successRate,
      avgStall,
      notifiedRate,
      completedTasks,
      byState,
      bySystem,
      byLawyer,
    };
  }, [cases, activeCases, lawyers, movements, tasks]);

  const handlePredict = async () => {
    const target = cases.find((c) => c.id === predictCaseId);
    if (!target) return;
    setPredicting(true);
    setPrediction(null);
    try {
      const movs = movements
        .filter((m) => m.caseId === target.id)
        .slice(0, 5)
        .map((m) => `${m.date}: ${m.title}`)
        .join(' | ');
      const finalized = cases.filter((c) => c.outcome !== 'Em Aberto');
      const hist = `Total de casos: ${cases.length}. Finalizados/com desfecho: ${finalized.length}. Taxa favorável/acordo: ${metrics.successRate}%. Média de dias sem andamento na carteira ativa: ${metrics.avgStall} dias.`;

      const resp = await fetch('/api/ai/predict-case', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cnjNumber: target.cnjNumber,
          uf: target.uf,
          tribunal: target.tribunal,
          system: target.system,
          caseClass: target.caseClass,
          subject: target.subject,
          claimValue: target.claimValue,
          daysStalled: daysSince(target.lastMovementDate),
          status: target.status,
          movementsSummary: movs,
          historicalSummary: hist,
        }),
      });
      const json = await resp.json();
      if (!resp.ok) {
        onToast(json.error || 'Falha ao gerar previsão.');
        return;
      }
      setPrediction(json);
    } catch {
      onToast('Erro de conexão ao consultar análise preditiva.');
    } finally {
      setPredicting(false);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      `relatorio-pauta-${new Date().toISOString().slice(0, 10)}.csv`,
      ['CNJ', 'UF', 'Tribunal', 'Sistema', 'Vara', 'Cliente', 'Advogado', 'Fase', 'Resultado', 'Dias Parado', 'Valor (R$)', 'Telefone Gabinete', 'E-mail Gabinete'],
      cases.map((c) => [
        c.cnjNumber,
        c.uf,
        c.tribunal,
        c.system,
        c.courtUnit,
        c.clientName,
        c.lawyerName,
        c.status,
        c.outcome,
        c.status === 'Finalizado' ? 0 : daysSince(c.lastMovementDate),
        c.claimValue,
        c.courtPhone,
        c.courtEmail,
      ]),
    );
    onToast('Relatório CSV exportado.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-600">
          Indicadores consolidados de produtividade, ritmo processual por tribunal e análise preditiva com IA.
        </p>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={cases.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#1E3A5F] border border-[#1E3A5F] bg-white hover:bg-[#F0F4F8] cursor-pointer disabled:opacity-50"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Exportar relatório CSV</span>
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs text-slate-500">Taxa favorável / acordo</p>
          <p className="font-display text-3xl font-semibold text-[#0F172A] tabular-nums mt-2">
            {metrics.finalizedCount ? `${metrics.successRate}%` : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">{metrics.finalizedCount} caso(s) com desfecho</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Média sem movimentação</p>
          <p className="font-display text-3xl font-semibold text-[#0F172A] tabular-nums mt-2">
            {metrics.avgStall}d
          </p>
          <p className="text-xs text-slate-500 mt-1">Meta interna: abaixo de 50d</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Clientes notificados</p>
          <p className="font-display text-3xl font-semibold text-[#0F172A] tabular-nums mt-2">
            {movements.length ? `${metrics.notifiedRate}%` : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">{movements.length} movimentação(ões)</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Entregas da secretaria</p>
          <p className="font-display text-3xl font-semibold text-[#0F172A] tabular-nums mt-2">
            {metrics.completedTasks}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">de {tasks.length} tarefa(s) registradas</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 p-5">
          <h3 className="text-sm font-semibold text-[#0F172A] mb-4">Processos por estado (UF)</h3>
          <div className="h-60">
            {metrics.byState.length === 0 ? (
              <p className="text-xs text-slate-400 pt-10 text-center">Sem dados ainda.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.byState}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="uf" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="total" name="Processos" fill="#1E3A5F" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="bg-white border border-slate-200 p-5">
          <h3 className="text-sm font-semibold text-[#0F172A] mb-4">Processos por sistema judicial</h3>
          <div className="h-60">
            {metrics.bySystem.length === 0 ? (
              <p className="text-xs text-slate-400 pt-10 text-center">Sem dados ainda.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.bySystem}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="system" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="total" name="Processos" fill="#9A6B2F" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      {/* Productivity by Lawyer Table */}
      <section className="bg-white border border-slate-200 overflow-x-auto">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-[#0F172A]">Produtividade por advogado</h3>
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-[#F8F9FB] text-slate-500 font-medium">
              <th className="py-2.5 px-5">Advogado</th>
              <th className="py-2.5 px-4">OAB</th>
              <th className="py-2.5 px-4 text-right">Ativos</th>
              <th className="py-2.5 px-4 text-right">Parados +50d</th>
              <th className="py-2.5 px-4 text-right">Finalizados</th>
              <th className="py-2.5 px-4 text-right">Tarefas concluídas</th>
              <th className="py-2.5 px-5 text-right">Valor em carteira</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {metrics.byLawyer.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-6 text-center text-slate-400">
                  Cadastre advogados para acompanhar produtividade individual.
                </td>
              </tr>
            ) : (
              metrics.byLawyer.map((r) => (
                <tr key={r.oab}>
                  <td className="py-3 px-5 font-medium text-[#0F172A]">{r.name}</td>
                  <td className="py-3 px-4 font-mono text-slate-600">{r.oab}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{r.active}</td>
                  <td className={`py-3 px-4 text-right font-mono tabular-nums ${r.stalled > 0 ? 'text-[#B91C1C] font-semibold' : ''}`}>
                    {r.stalled}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{r.finalized}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{r.completedTasks}</td>
                  <td className="py-3 px-5 text-right font-mono tabular-nums text-[#0F172A]">
                    {formatCurrency(r.value)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      {/* AI Case Predictability */}
      <section className="bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#0F172A]">
              Previsibilidade de caso com IA
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Estimativa analítica baseada na classe, estágio processual e histórico consolidado do escritório.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={predictCaseId}
              onChange={(e) => setPredictCaseId(e.target.value)}
              className="px-3 py-2 text-xs bg-white border border-slate-300 max-w-xs"
            >
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.cnjNumber} — {c.tribunal}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!predictCaseId || predicting}
              onClick={handlePredict}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {predicting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>{predicting ? 'Analisando...' : 'Analisar previsibilidade'}</span>
            </button>
          </div>
        </div>

        {prediction && (
          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
            <div className="lg:col-span-4 space-y-4">
              <div>
                <p className="text-slate-500">Estimativa de desfecho favorável / acordo</p>
                <p className="font-display text-4xl font-semibold text-[#1E3A5F] tabular-nums mt-1">
                  {prediction.successProbability}%
                </p>
              </div>
              <div className="flex items-center gap-6 pt-3 border-t border-slate-100">
                <div>
                  <p className="text-slate-500">Prazo estimado</p>
                  <p className="font-mono font-semibold text-[#0F172A] mt-0.5">
                    ~{prediction.estimatedDaysToDecision} dias
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Risco processual</p>
                  <p className="font-semibold text-[#0F172A] mt-0.5">{prediction.riskLevel}</p>
                </div>
              </div>
            </div>
            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="font-semibold text-[#0F172A] mb-1.5">Pontos favoráveis</p>
                <ul className="space-y-1 text-slate-700 list-disc pl-4">
                  {prediction.keyStrengths.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-[#0F172A] mb-1.5">Pontos de atenção / risco</p>
                <ul className="space-y-1 text-slate-700 list-disc pl-4">
                  {prediction.keyRisks.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              </div>
              <div className="sm:col-span-2 pt-3 border-t border-slate-100 space-y-2">
                <p className="text-slate-700">
                  <strong className="text-[#0F172A]">Próxima ação recomendada:</strong> {prediction.recommendedNextStep}
                </p>
                <p className="text-slate-500">{prediction.historicalBasis}</p>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
