import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Loader2,
  Mail,
  MessageSquare,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { buildMailtoUrl, buildWhatsAppUrl, formatDateBR } from '../lib/formatters';
import type { LegalCase, Movement } from '../types/legal';

interface MovementsViewProps {
  cases: LegalCase[];
  movements: Movement[];
  focusCaseId?: string | null;
  onClearFocus: () => void;
  onCreateMovement: (data: Omit<Movement, 'id' | 'ownerId'>) => Promise<void>;
  onUpdateDrafts: (
    movementId: string,
    drafts: Pick<Movement, 'aiSummary' | 'whatsappDraft' | 'emailSubject' | 'emailDraft'>,
  ) => Promise<void>;
  onMarkNotified: (movementId: string, channel: 'WhatsApp' | 'E-mail' | 'Ambos') => Promise<void>;
  onToast: (msg: string) => void;
}

export function MovementsView({
  cases,
  movements,
  focusCaseId,
  onClearFocus,
  onCreateMovement,
  onUpdateDrafts,
  onMarkNotified,
  onToast,
}: MovementsViewProps) {
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'NOTIFIED'>('ALL');
  const [aiLoadingId, setAiLoadingId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [draftEdits, setDraftEdits] = useState<Record<string, { whatsapp: string; emailSubject: string; emailBody: string }>>({});
  const [form, setForm] = useState({
    caseId: focusCaseId || cases[0]?.id || '',
    date: new Date().toISOString().slice(0, 10),
    type: 'Despacho',
    title: '',
    rawText: '',
  });

  const list = useMemo(() => {
    return movements
      .filter((m) => {
        if (focusCaseId && m.caseId !== focusCaseId) return false;
        if (filter === 'PENDING') return !m.clientNotified;
        if (filter === 'NOTIFIED') return m.clientNotified;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [movements, focusCaseId, filter]);

  const caseById = useMemo(() => new Map(cases.map((c) => [c.id, c])), [cases]);

  const handleSummarize = async (m: Movement) => {
    const linked = caseById.get(m.caseId);
    setAiLoadingId(m.id);
    try {
      const resp = await fetch('/api/ai/summarize-movement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cnjNumber: m.cnjNumber,
          tribunal: m.tribunal,
          clientName: linked?.clientName || 'Cliente',
          lawyerName: linked?.lawyerName || 'Equipe Jurídica',
          movementType: m.type,
          movementDate: m.date,
          rawText: m.rawText,
        }),
      });
      const json = await resp.json();
      if (!resp.ok) {
        onToast(json.error || 'Falha ao resumir movimentação.');
        return;
      }
      await onUpdateDrafts(m.id, {
        aiSummary: json.aiSummary || '',
        whatsappDraft: json.whatsappDraft || '',
        emailSubject: json.emailSubject || `Atualização do processo ${m.cnjNumber}`,
        emailDraft: json.emailDraft || '',
      });
      setDraftEdits((prev) => ({
        ...prev,
        [m.id]: {
          whatsapp: json.whatsappDraft || '',
          emailSubject: json.emailSubject || `Atualização do processo ${m.cnjNumber}`,
          emailBody: json.emailDraft || '',
        },
      }));
      onToast(
        json.suggestedDeadlineDays > 0
          ? `Resumo gerado. Atenção: possível prazo de ${json.suggestedDeadlineDays} dia(s) úteis identificado.`
          : 'Resumo e mensagens prontas para WhatsApp e e-mail gerados.',
      );
    } catch {
      onToast('Erro de conexão ao gerar resumo com IA.');
    } finally {
      setAiLoadingId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = caseById.get(form.caseId);
    if (!target || !form.title.trim() || !form.rawText.trim()) return;
    await onCreateMovement({
      caseId: target.id,
      cnjNumber: target.cnjNumber,
      uf: target.uf,
      tribunal: target.tribunal,
      date: form.date,
      type: form.type,
      title: form.title.trim(),
      rawText: form.rawText.trim(),
      aiSummary: '',
      whatsappDraft: '',
      emailSubject: '',
      emailDraft: '',
      clientNotified: false,
      notifiedChannel: 'Nenhum',
      notifiedAt: '',
      source: 'Manual',
    });
    setCreateOpen(false);
    setForm((prev) => ({ ...prev, title: '', rawText: '' }));
    onToast('Movimentação registrada.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 p-1 bg-slate-100">
            {[
              { id: 'ALL', label: `Todas (${movements.length})` },
              { id: 'PENDING', label: `A notificar (${movements.filter((m) => !m.clientNotified).length})` },
              { id: 'NOTIFIED', label: 'Notificadas' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id as typeof filter)}
                className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  filter === t.id ? 'bg-white text-[#0F172A] shadow-sm' : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          {focusCaseId && (
            <button
              type="button"
              onClick={onClearFocus}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#1E3A5F] bg-[#F0F4F8] border border-[#CBD5E1] cursor-pointer"
            >
              <span>Filtrando um processo</span>
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          disabled={cases.length === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Registrar movimentação</span>
        </button>
      </div>

      {list.length === 0 ? (
        <div className="bg-white border border-slate-200 p-10 text-center">
          <p className="text-sm font-medium text-slate-800">Nenhuma movimentação neste filtro.</p>
          <p className="text-xs text-slate-500 mt-1">
            Sincronize sua OAB no DJEN/CNJ ou registre um novo andamento para gerar o aviso ao cliente.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {list.map((m) => {
            const linked = caseById.get(m.caseId);
            const edit = draftEdits[m.id] || {
              whatsapp: m.whatsappDraft,
              emailSubject: m.emailSubject || `Atualização do processo ${m.cnjNumber}`,
              emailBody: m.emailDraft,
            };
            const hasDrafts = Boolean(m.aiSummary || m.whatsappDraft || m.emailDraft);

            return (
              <article key={m.id} className="bg-white border border-slate-200 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="font-mono font-semibold text-[#0F172A]">{m.cnjNumber}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-[#1E3A5F] font-medium">{m.tribunal} ({m.uf})</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-mono text-slate-500">{formatDateBR(m.date)}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-slate-500">{m.source}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-[#0F172A] mt-1.5">{m.title}</h3>
                    {linked && (
                      <p className="text-xs text-slate-500 mt-0.5">
                        Cliente: <span className="font-medium text-slate-700">{linked.clientName}</span>
                        {linked.clientPhone ? ` · ${linked.clientPhone}` : ''}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {m.clientNotified ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#166534]">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Notificado ({m.notifiedChannel})</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={aiLoadingId === m.id}
                        onClick={() => handleSummarize(m)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] cursor-pointer whitespace-nowrap disabled:opacity-60"
                      >
                        {aiLoadingId === m.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        <span>{hasDrafts ? 'Regerar resumo IA' : 'Resumir com IA'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Official raw movement text */}
                <div className="text-xs text-slate-600 leading-relaxed bg-[#F8F9FB] border border-slate-200 p-3.5">
                  <p className="font-medium text-slate-800 mb-1">Texto da publicação oficial</p>
                  <p>{m.rawText}</p>
                </div>

                {/* AI Summary & Client WhatsApp/Email dispatch */}
                {hasDrafts && (
                  <div className="pt-2 space-y-4">
                    {m.aiSummary && (
                      <div className="text-xs leading-relaxed">
                        <p className="font-semibold text-[#0F172A] mb-1">Resumo executivo (IA)</p>
                        <p className="text-slate-700">{m.aiSummary}</p>
                      </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {/* WhatsApp Box */}
                      <div className="border border-slate-200 p-4 flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#0F172A]">Mensagem para WhatsApp</span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(edit.whatsapp).catch(() => {});
                              onToast('Mensagem de WhatsApp copiada.');
                            }}
                            className="inline-flex items-center gap-1 text-[11px] text-slate-600 hover:text-[#1E3A5F] cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                            <span>Copiar</span>
                          </button>
                        </div>
                        <textarea
                          rows={4}
                          value={edit.whatsapp}
                          onChange={(e) =>
                            setDraftEdits((prev) => ({
                              ...prev,
                              [m.id]: { ...edit, whatsapp: e.target.value },
                            }))
                          }
                          className="w-full text-xs leading-relaxed border border-slate-300 p-2.5 focus:outline-none focus:border-[#1E3A5F]"
                        />
                        <div className="flex items-center gap-2">
                          <a
                            href={buildWhatsAppUrl(linked?.clientPhone || '', edit.whatsapp)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => onMarkNotified(m.id, m.notifiedChannel === 'E-mail' ? 'Ambos' : 'WhatsApp')}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] hover:bg-[#DCFCE7]"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>Enviar no WhatsApp</span>
                          </a>
                        </div>
                      </div>

                      {/* Email Box */}
                      <div className="border border-slate-200 p-4 flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#0F172A]">E-mail para o cliente</span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(`${edit.emailSubject}\n\n${edit.emailBody}`).catch(() => {});
                              onToast('Texto do e-mail copiado.');
                            }}
                            className="inline-flex items-center gap-1 text-[11px] text-slate-600 hover:text-[#1E3A5F] cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                            <span>Copiar</span>
                          </button>
                        </div>
                        <textarea
                          rows={4}
                          value={edit.emailBody}
                          onChange={(e) =>
                            setDraftEdits((prev) => ({
                              ...prev,
                              [m.id]: { ...edit, emailBody: e.target.value },
                            }))
                          }
                          className="w-full text-xs leading-relaxed border border-slate-300 p-2.5 focus:outline-none focus:border-[#1E3A5F]"
                        />
                        <div className="flex items-center gap-2">
                          <a
                            href={buildMailtoUrl(linked?.clientEmail || '', edit.emailSubject, edit.emailBody)}
                            onClick={() => onMarkNotified(m.id, m.notifiedChannel === 'WhatsApp' ? 'Ambos' : 'E-mail')}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1E3A5F] bg-[#F0F4F8] border border-[#CBD5E1] hover:bg-[#E2E8F0]"
                          >
                            <Mail className="w-3.5 h-3.5" />
                            <span>Abrir e-mail pronto</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Manual movement modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleCreate} className="bg-white border border-slate-200 w-full max-w-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#0F172A]">Nova movimentação</h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="text-slate-400 hover:text-slate-900 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Processo *</label>
                <select
                  value={form.caseId}
                  onChange={(e) => setForm({ ...form, caseId: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300"
                >
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>{c.cnjNumber} — {c.clientName}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Data</label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full px-3 py-2 font-mono border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Tipo</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300"
                  >
                    <option>Intimação</option>
                    <option>Despacho</option>
                    <option>Decisão Interlocutória</option>
                    <option>Sentença</option>
                    <option>Audiência</option>
                    <option>Certidão</option>
                    <option>Acórdão</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Título resumido *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Ex.: Intimação para apresentação de contrarrazões"
                  className="w-full px-3 py-2 border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Texto oficial *</label>
                <textarea
                  required
                  rows={5}
                  value={form.rawText}
                  onChange={(e) => setForm({ ...form, rawText: e.target.value })}
                  placeholder="Cole aqui o teor da publicação, despacho ou decisão..."
                  className="w-full px-3 py-2 border border-slate-300"
                />
              </div>
            </div>
            <div className="px-6 py-3 border-t border-slate-200 flex justify-end gap-2 bg-[#F8F9FB]">
              <button type="button" onClick={() => setCreateOpen(false)} className="px-3 py-1.5 text-xs text-slate-600 cursor-pointer">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] cursor-pointer">
                Registrar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
