import { useMemo, useState } from 'react';
import { Copy, ExternalLink, Loader2, Mail, Phone, Sparkles, Video, X } from 'lucide-react';
import {
  buildMailtoUrl,
  dateDaysAhead,
  daysSince,
  formatDateBR,
  getStallTier,
} from '../lib/formatters';
import type { CallLog, LegalCase } from '../types/legal';

interface StalledCasesViewProps {
  cases: LegalCase[];
  callLogs: CallLog[];
  onLogCall: (data: Omit<CallLog, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;
  onSelectCase: (c: LegalCase) => void;
  onToast: (msg: string) => void;
}

export function StalledCasesView({
  cases,
  callLogs,
  onLogCall,
  onSelectCase,
  onToast,
}: StalledCasesViewProps) {
  const [tierFilter, setTierFilter] = useState<'ALL' | '50' | '90' | '150'>('ALL');
  const [activeCallCase, setActiveCallCase] = useState<LegalCase | null>(null);
  const [callForm, setCallForm] = useState({
    contactName: '',
    channel: 'Telefone' as CallLog['channel'],
    outcome: '',
    nextFollowUp: dateDaysAhead(7),
    notes: '',
  });
  const [aiModal, setAiModal] = useState<{
    legalCase: LegalCase;
    subject: string;
    body: string;
    callScript: string;
  } | null>(null);
  const [aiLoadingId, setAiLoadingId] = useState<string | null>(null);

  const stalled = useMemo(() => {
    return cases
      .filter((c) => c.status !== 'Finalizado')
      .map((c) => ({ legalCase: c, days: daysSince(c.lastMovementDate) }))
      .filter(({ days }) => {
        if (days < 50) return false;
        if (tierFilter === '150') return days >= 150;
        if (tierFilter === '90') return days >= 90 && days < 150;
        if (tierFilter === '50') return days >= 50 && days < 90;
        return true;
      })
      .sort((a, b) => b.days - a.days);
  }, [cases, tierFilter]);

  const handleGenerateStallEmail = async (c: LegalCase, days: number) => {
    setAiLoadingId(c.id);
    try {
      const resp = await fetch('/api/ai/stall-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cnjNumber: c.cnjNumber,
          tribunal: c.tribunal,
          courtUnit: c.courtUnit,
          judgeName: c.judgeName,
          clientName: c.clientName,
          lawyerName: c.lawyerName || 'Equipe Jurídica',
          lawyerOab: `OAB (${c.uf})`,
          daysStalled: days,
          lastMovementTitle: c.lastMovementTitle,
        }),
      });
      const json = await resp.json();
      if (!resp.ok) {
        onToast(json.error || 'Erro ao gerar e-mail de cobrança.');
        return;
      }
      setAiModal({
        legalCase: c,
        subject: json.subject || `Solicitação de celeridade — ${c.cnjNumber}`,
        body: json.body || '',
        callScript: json.callScript || '',
      });
    } catch {
      onToast('Erro de conexão ao gerar cobrança com IA.');
    } finally {
      setAiLoadingId(null);
    }
  };

  const handleSaveCallLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCallCase || !callForm.outcome.trim()) return;
    await onLogCall({
      caseId: activeCallCase.id,
      cnjNumber: activeCallCase.cnjNumber,
      contactName: callForm.contactName.trim() || 'Secretaria / Gabinete',
      channel: callForm.channel,
      outcome: callForm.outcome.trim(),
      nextFollowUp: callForm.nextFollowUp,
      notes: callForm.notes.trim(),
    });
    setActiveCallCase(null);
    setCallForm({ contactName: '', channel: 'Telefone', outcome: '', nextFollowUp: dateDaysAhead(7), notes: '' });
    onToast('Cobrança ao gabinete registrada.');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#0F172A]">
            Fila de processos parados (+50 dias)
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Processos sem movimentação relevante há 50 dias ou mais. Utilize os contatos diretos do
            gabinete, gere um roteiro de ligação com IA ou envie memorial formal de celeridade.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 shrink-0">
          {[
            { id: 'ALL', label: 'Todos (+50d)' },
            { id: '50', label: '50–89d' },
            { id: '90', label: '90–149d' },
            { id: '150', label: '150+d' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTierFilter(tab.id as typeof tierFilter)}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                tierFilter === tab.id ? 'bg-white text-[#0F172A] shadow-sm' : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {stalled.length === 0 ? (
        <div className="bg-white border border-slate-200 p-10 text-center">
          <p className="text-sm font-medium text-slate-800">
            Nenhum processo nesta faixa de paralisação.
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Assim que um processo completar 50 dias sem nova movimentação, ele aparecerá aqui automaticamente.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {stalled.map(({ legalCase: c, days }) => {
            const tier = getStallTier(days);
            const logs = callLogs.filter((l) => l.caseId === c.id);
            return (
              <article key={c.id} className="bg-white border border-slate-200 p-5">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                      <span className={`px-2 py-0.5 border font-medium ${tier.colorClass}`}>
                        {tier.label} · {days} dias parado
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-mono font-semibold text-[#0F172A]">{c.tribunal} ({c.uf})</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-slate-500">{c.system}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectCase(c)}
                      className="font-mono text-base font-semibold text-[#0F172A] hover:text-[#1E3A5F] mt-2 block text-left cursor-pointer"
                    >
                      {c.cnjNumber}
                    </button>
                    <p className="text-xs text-slate-700 mt-1">
                      <span className="font-medium">{c.clientName}</span> vs. {c.opposingParty} · Resp.: {c.lawyerName || 'Sem vínculo'}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {c.courtUnit} {c.judgeName ? `· ${c.judgeName}` : ''}
                    </p>
                    <p className="text-xs text-slate-600 mt-2">
                      Última mov. ({formatDateBR(c.lastMovementDate)}): <span className="font-medium">{c.lastMovementTitle}</span>
                    </p>
                  </div>

                  {/* Direct cabinet actions */}
                  <div className="flex flex-col gap-2 lg:min-w-[260px] shrink-0">
                    <div className="flex flex-wrap gap-2">
                      {c.courtPhone && (
                        <a
                          href={`tel:${c.courtPhone.replace(/[^\d+]/g, '')}`}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-mono font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] whitespace-nowrap"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>{c.courtPhone}</span>
                        </a>
                      )}
                      <a
                        href={c.balcaoUrl || c.portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1E3A5F] border border-[#1E3A5F] hover:bg-[#F0F4F8] whitespace-nowrap"
                      >
                        <Video className="w-3.5 h-3.5" />
                        <span>Balcão</span>
                      </a>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={aiLoadingId === c.id}
                        onClick={() => handleGenerateStallEmail(c, days)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 cursor-pointer whitespace-nowrap disabled:opacity-60"
                      >
                        {aiLoadingId === c.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                        <span>E-mail / roteiro IA</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveCallCase(c)}
                        className="px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                      >
                        Registrar ligação
                      </button>
                    </div>
                    {c.courtEmail && (
                      <p className="text-[11px] text-slate-500 font-mono truncate">
                        {c.courtEmail}
                      </p>
                    )}
                  </div>
                </div>

                {logs.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-600">
                    <span className="font-medium text-slate-800">Última cobrança ({logs[0].channel}):</span>{' '}
                    {logs[0].outcome}
                    {logs[0].nextFollowUp && (
                      <span className="text-slate-400 font-mono ml-2">
                        · Retorno: {formatDateBR(logs[0].nextFollowUp)}
                      </span>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Call Log Modal */}
      {activeCallCase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleSaveCallLog} className="bg-white border border-slate-200 w-full max-w-md">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#0F172A]">Registrar cobrança</h3>
              <button type="button" onClick={() => setActiveCallCase(null)} className="text-slate-400 hover:text-slate-900 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <p className="font-mono font-medium text-slate-700">{activeCallCase.cnjNumber}</p>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Canal utilizado</label>
                <select
                  value={callForm.channel}
                  onChange={(e) => setCallForm({ ...callForm, channel: e.target.value as CallLog['channel'] })}
                  className="w-full px-3 py-2 bg-white border border-slate-300"
                >
                  <option value="Telefone">Telefone</option>
                  <option value="Balcão Virtual">Balcão Virtual</option>
                  <option value="E-mail">E-mail</option>
                  <option value="Presencial">Presencial</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Pessoa atendida no gabinete</label>
                <input
                  value={callForm.contactName}
                  onChange={(e) => setCallForm({ ...callForm, contactName: e.target.value })}
                  placeholder="Ex.: Assessor Carlos / Secretaria"
                  className="w-full px-3 py-2 border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Resultado / Retorno *</label>
                <textarea
                  required
                  rows={2}
                  value={callForm.outcome}
                  onChange={(e) => setCallForm({ ...callForm, outcome: e.target.value })}
                  placeholder="Ex.: Informaram que entra na fila de despachos desta semana."
                  className="w-full px-3 py-2 border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Próximo acompanhamento</label>
                <input
                  type="date"
                  value={callForm.nextFollowUp}
                  onChange={(e) => setCallForm({ ...callForm, nextFollowUp: e.target.value })}
                  className="w-full px-3 py-2 font-mono border border-slate-300"
                />
              </div>
            </div>
            <div className="px-5 py-3 border-t border-slate-200 flex justify-end gap-2 bg-[#F8F9FB]">
              <button type="button" onClick={() => setActiveCallCase(null)} className="px-3 py-1.5 text-xs text-slate-600 cursor-pointer">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] cursor-pointer">
                Salvar registro
              </button>
            </div>
          </form>
        </div>
      )}

      {/* AI Follow-up Email & Script Modal */}
      {aiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                  Cobrança formal e roteiro de ligação
                </h3>
                <p className="text-xs font-mono text-slate-500">{aiModal.legalCase.cnjNumber}</p>
              </div>
              <button type="button" onClick={() => setAiModal(null)} className="text-slate-400 hover:text-slate-900 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              <div className="p-4 bg-[#F8F9FB] border border-slate-200">
                <p className="font-semibold text-[#0F172A] mb-1">Roteiro curto para ligação telefônica</p>
                <p className="text-slate-700 leading-relaxed">{aiModal.callScript}</p>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Assunto do e-mail</label>
                <input
                  value={aiModal.subject}
                  onChange={(e) => setAiModal({ ...aiModal, subject: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Corpo do e-mail institucional</label>
                <textarea
                  rows={9}
                  value={aiModal.body}
                  onChange={(e) => setAiModal({ ...aiModal, body: e.target.value })}
                  className="w-full px-3 py-2 leading-relaxed border border-slate-300"
                />
              </div>
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 flex flex-wrap justify-between gap-2 bg-[#F8F9FB]">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(`${aiModal.subject}\n\n${aiModal.body}`).catch(() => {});
                  onToast('Texto copiado para a área de transferência.');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar e-mail</span>
              </button>
              <div className="flex gap-2">
                {aiModal.legalCase.courtEmail && (
                  <a
                    href={buildMailtoUrl(aiModal.legalCase.courtEmail, aiModal.subject, aiModal.body)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49]"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Abrir no e-mail</span>
                  </a>
                )}
                <a
                  href={aiModal.legalCase.balcaoUrl || aiModal.legalCase.portalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1E3A5F] border border-[#1E3A5F] bg-white hover:bg-[#F0F4F8]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Balcão Virtual</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
