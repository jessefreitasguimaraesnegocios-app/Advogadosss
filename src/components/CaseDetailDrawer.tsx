import { useState } from 'react';
import {
  Check,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  RefreshCw,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { getCourtByUf } from '../data/brazilianCourts';
import {
  buildMailtoUrl,
  buildWhatsAppUrl,
  daysSince,
  formatCurrency,
  formatDateBR,
  getStallTier,
} from '../lib/formatters';
import type { CallLog, CaseOutcome, CaseStatus, Lawyer, LegalCase, Movement } from '../types/legal';

interface CaseDetailDrawerProps {
  legalCase: LegalCase | null;
  movements: Movement[];
  callLogs: CallLog[];
  lawyers: Lawyer[];
  onClose: () => void;
  onUpdate: (caseId: string, patch: Omit<LegalCase, 'id' | 'ownerId'>) => Promise<void>;
  onDelete: (caseId: string) => Promise<void>;
  onOpenAiStudio: (legalCase: LegalCase) => void;
  onOpenMovementsForCase: (caseId: string) => void;
  onToast: (msg: string) => void;
}

const STATUSES: CaseStatus[] = [
  'Abertura', 'Em Andamento', 'Prazo Aberto', 'Concluso', 'Aguardando Decisão', 'Recurso', 'Finalizado',
];
const OUTCOMES: CaseOutcome[] = [
  'Em Aberto', 'Procedente', 'Parcialmente Procedente', 'Acordo', 'Improcedente', 'Extinto',
];

export function CaseDetailDrawer({
  legalCase,
  movements,
  callLogs,
  lawyers,
  onClose,
  onUpdate,
  onDelete,
  onOpenAiStudio,
  onOpenMovementsForCase,
  onToast,
}: CaseDetailDrawerProps) {
  const [saving, setSaving] = useState(false);
  const [datajudLoading, setDatajudLoading] = useState(false);
  const [editPhone, setEditPhone] = useState<string | null>(null);
  const [editEmail, setEditEmail] = useState<string | null>(null);
  const [editJudge, setEditJudge] = useState<string | null>(null);
  const [editNotes, setEditNotes] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!legalCase) return null;

  const stalledDays = legalCase.status === 'Finalizado' ? 0 : daysSince(legalCase.lastMovementDate);
  const tier = getStallTier(stalledDays);
  const court = getCourtByUf(legalCase.uf);
  const caseMovements = movements
    .filter((m) => m.caseId === legalCase.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const caseCalls = callLogs.filter((l) => l.caseId === legalCase.id);

  const phoneVal = editPhone ?? legalCase.courtPhone;
  const emailVal = editEmail ?? legalCase.courtEmail;
  const judgeVal = editJudge ?? legalCase.judgeName;
  const notesVal = editNotes ?? legalCase.notes;

  const handleSavePatch = async (overrides?: Partial<Omit<LegalCase, 'id' | 'ownerId'>>) => {
    setSaving(true);
    try {
      const { id: _id, ownerId: _owner, ...rest } = legalCase;
      await onUpdate(legalCase.id, {
        ...rest,
        courtPhone: phoneVal,
        courtEmail: emailVal,
        judgeName: judgeVal,
        notes: notesVal,
        ...overrides,
      });
      setEditPhone(null);
      setEditEmail(null);
      setEditJudge(null);
      setEditNotes(null);
      onToast('Ficha do processo atualizada.');
    } finally {
      setSaving(false);
    }
  };

  const handleDatajudEnrich = async () => {
    setDatajudLoading(true);
    try {
      const resp = await fetch('/api/datajud/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cnjNumber: legalCase.cnjNumber, alias: court.datajudAlias }),
      });
      const json = await resp.json();
      if (!resp.ok) {
        onToast(json.error || 'DataJud indisponível para este processo.');
        return;
      }
      const proc = json.process as Record<string, unknown>;
      const classe = (proc.classe as { nome?: string } | undefined)?.nome || legalCase.caseClass;
      const orgao = (proc.orgaoJulgador as { nome?: string } | undefined)?.nome || legalCase.courtUnit;
      const ultMov = Array.isArray(proc.movimentos) ? (proc.movimentos[0] as { nome?: string; dataHora?: string }) : undefined;
      await handleSavePatch({
        caseClass: classe,
        courtUnit: orgao,
        lastMovementTitle: ultMov?.nome || legalCase.lastMovementTitle,
        lastMovementDate: ultMov?.dataHora ? ultMov.dataHora.slice(0, 10) : legalCase.lastMovementDate,
      });
      onToast('Dados enriquecidos via API oficial DataJud/CNJ.');
    } catch {
      onToast('Erro de comunicação ao consultar o DataJud.');
    } finally {
      setDatajudLoading(false);
    }
  };

  const copyCnjAndOpen = (url: string, label: string) => {
    navigator.clipboard?.writeText(legalCase.cnjNumber).catch(() => {});
    onToast(`Número CNJ copiado. Abrindo ${label}...`);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
      <div className="bg-white w-full max-w-2xl h-full flex flex-col border-l border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span className="font-semibold text-[#1E3A5F]">{legalCase.tribunal} · {legalCase.uf}</span>
              <span aria-hidden="true">·</span>
              <span>Sistema {legalCase.system}</span>
              <span aria-hidden="true">·</span>
              <span>{legalCase.instance}</span>
            </div>
            <h2 className="font-mono text-lg font-semibold text-[#0F172A] mt-1 break-all">
              {legalCase.cnjNumber}
            </h2>
            <p className="text-sm text-slate-700 mt-0.5">{legalCase.clientName} × {legalCase.opposingParty}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar ficha"
            className="p-1.5 text-slate-400 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Quick external & cabinet action row */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => copyCnjAndOpen(legalCase.portalUrl || court.portalUrl, `portal ${legalCase.system}`)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] transition-colors cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Abrir no {legalCase.system}</span>
            </button>
            <button
              type="button"
              onClick={() => copyCnjAndOpen(legalCase.balcaoUrl || court.balcaoVirtualUrl, 'Balcão Virtual')}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#1E3A5F] border border-[#1E3A5F] hover:bg-[#F0F4F8] transition-colors cursor-pointer"
            >
              <Video className="w-3.5 h-3.5" />
              <span>Balcão Virtual</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAiStudio(legalCase);
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Gerar peça IA</span>
            </button>
            <button
              type="button"
              onClick={handleDatajudEnrich}
              disabled={datajudLoading}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60"
            >
              {datajudLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              <span>Atualizar DataJud</span>
            </button>
          </div>

          {/* Stall alert bar */}
          {stalledDays >= 50 && (
            <div className={`px-4 py-3 border text-xs ${tier.colorClass}`}>
              <span className="font-semibold">{tier.label}: {stalledDays} dias sem movimentação.</span>{' '}
              Último andamento em {formatDateBR(legalCase.lastMovementDate)} — recomendamos acionar o gabinete pelos contatos abaixo.
            </div>
          )}

          {/* Core status controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-6 border-b border-slate-200">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Fase processual</label>
              <select
                value={legalCase.status}
                onChange={(e) => handleSavePatch({ status: e.target.value as CaseStatus })}
                className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
              >
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Resultado / Desfecho</label>
              <select
                value={legalCase.outcome}
                onChange={(e) => handleSavePatch({ outcome: e.target.value as CaseOutcome })}
                className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
              >
                {OUTCOMES.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Advogado responsável</label>
              <select
                value={legalCase.lawyerId}
                onChange={(e) => {
                  const chosen = lawyers.find((l) => l.id === e.target.value);
                  handleSavePatch({ lawyerId: e.target.value, lawyerName: chosen?.name || '' });
                }}
                className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
              >
                <option value="">Sem vínculo</option>
                {lawyers.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
          </div>

          {/* Summary metadata grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-6 border-b border-slate-200 text-xs">
            <div>
              <p className="text-slate-500">Valor da causa</p>
              <p className="font-mono font-semibold text-[#0F172A] mt-1">{formatCurrency(legalCase.claimValue)}</p>
            </div>
            <div>
              <p className="text-slate-500">Classe</p>
              <p className="font-medium text-[#0F172A] mt-1">{legalCase.caseClass || '—'}</p>
            </div>
            <div>
              <p className="text-slate-500">Assunto</p>
              <p className="font-medium text-[#0F172A] mt-1">{legalCase.subject || '—'}</p>
            </div>
            <div>
              <p className="text-slate-500">Última mov.</p>
              <p className="font-mono font-medium text-[#0F172A] mt-1">{formatDateBR(legalCase.lastMovementDate)}</p>
            </div>
          </div>

          {/* Court cabinet contact section */}
          <div className="pb-6 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-[#0F172A]">Contato do Gabinete / Secretaria</h3>
            <p className="text-xs text-slate-500 mt-0.5">{legalCase.courtUnit}</p>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Magistrado(a) / Relator(a)</label>
                <input
                  type="text"
                  value={judgeVal}
                  onChange={(e) => setEditJudge(e.target.value)}
                  placeholder="Ex.: Dr. Eduardo Vasconcelos"
                  className="w-full px-3 py-2 text-xs border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Telefone do gabinete / vara</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={phoneVal}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder={court.centralPhone}
                    className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
                  />
                  {phoneVal && (
                    <a
                      href={`tel:${phoneVal.replace(/[^\d+]/g, '')}`}
                      title="Ligar para o gabinete"
                      className="inline-flex items-center justify-center px-3 border border-slate-300 text-[#1E3A5F] hover:bg-slate-50"
                    >
                      <Phone className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-500 mb-1">E-mail da vara / gabinete</label>
                <div className="flex gap-1.5">
                  <input
                    type="email"
                    value={emailVal}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder={court.centralEmail}
                    className="flex-1 px-3 py-2 text-xs border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
                  />
                  {emailVal && (
                    <a
                      href={buildMailtoUrl(emailVal, `Processo ${legalCase.cnjNumber} — Consulta / Andamento`, `Prezados,\n\nSolicito informações sobre o andamento do processo nº ${legalCase.cnjNumber}.\n\nAtenciosamente,\n${legalCase.lawyerName}`)}
                      title="Enviar e-mail ao gabinete"
                      className="inline-flex items-center justify-center px-3 border border-slate-300 text-[#1E3A5F] hover:bg-slate-50"
                    >
                      <Mail className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Client contact bar */}
          <div className="pb-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">Cliente: {legalCase.clientName}</h3>
              <p className="text-xs text-slate-500 mt-0.5 font-mono">
                {legalCase.clientPhone || 'Sem telefone'} · {legalCase.clientEmail || 'Sem e-mail'}
              </p>
            </div>
            <div className="flex gap-2">
              {legalCase.clientPhone && (
                <a
                  href={buildWhatsAppUrl(
                    legalCase.clientPhone,
                    `Olá ${legalCase.clientName}, trazendo uma atualização do seu processo ${legalCase.cnjNumber} (${legalCase.tribunal}): ${legalCase.lastMovementTitle}.`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#166534] border border-[#BBF7D0] bg-[#F0FDF4] hover:bg-[#DCFCE7]"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
              )}
              {legalCase.clientEmail && (
                <a
                  href={buildMailtoUrl(
                    legalCase.clientEmail,
                    `Atualização do processo ${legalCase.cnjNumber}`,
                    `Prezado(a) ${legalCase.clientName},\n\nÚltima atualização registrada em ${formatDateBR(legalCase.lastMovementDate)}:\n${legalCase.lastMovementTitle}\n\nQualquer dúvida, nossa equipe está à disposição.`,
                  )}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>E-mail</span>
                </a>
              )}
            </div>
          </div>

          {/* Internal notes */}
          <div className="pb-6 border-b border-slate-200">
            <label className="block text-sm font-semibold text-[#0F172A] mb-2">Anotações estratégicas</label>
            <textarea
              rows={3}
              value={notesVal}
              onChange={(e) => setEditNotes(e.target.value)}
              className="w-full px-3 py-2 text-xs leading-relaxed border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
              placeholder="Estratégia processual, pendências de prova ou acordos em negociação..."
            />
            {(editPhone !== null || editEmail !== null || editJudge !== null || editNotes !== null) && (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSavePatch()}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] cursor-pointer disabled:opacity-60"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{saving ? 'Salvando...' : 'Salvar alterações'}</span>
              </button>
            )}
          </div>

          {/* Recent movements */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-[#0F172A]">Movimentações ({caseMovements.length})</h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenMovementsForCase(legalCase.id);
                }}
                className="text-xs font-medium text-[#1E3A5F] hover:underline cursor-pointer"
              >
                Ver e notificar cliente
              </button>
            </div>
            {caseMovements.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">Nenhuma movimentação detalhada vinculada ainda.</p>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200">
                {caseMovements.slice(0, 5).map((m) => (
                  <div key={m.id} className="p-3 text-xs">
                    <div className="flex items-center justify-between text-slate-500">
                      <span className="font-mono">{formatDateBR(m.date)} · {m.source}</span>
                      <span>{m.clientNotified ? `Notificado (${m.notifiedChannel})` : 'Pendente de envio'}</span>
                    </div>
                    <p className="font-medium text-[#0F172A] mt-1">{m.title}</p>
                    {m.aiSummary && <p className="text-slate-600 mt-1 leading-relaxed">{m.aiSummary}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Call logs */}
          {caseCalls.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A] mb-2">Histórico de cobranças ao gabinete</h3>
              <div className="divide-y divide-slate-200 border border-slate-200">
                {caseCalls.map((c) => (
                  <div key={c.id} className="p-3 text-xs">
                    <p className="font-medium text-[#0F172A]">{c.channel} — {c.contactName || 'Gabinete'}</p>
                    <p className="text-slate-600 mt-1">{c.outcome}</p>
                    {c.nextFollowUp && (
                      <p className="text-slate-400 font-mono mt-1">Próximo retorno: {formatDateBR(c.nextFollowUp)}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 flex items-center justify-between bg-[#F8F9FB] shrink-0">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 text-xs text-red-700 hover:underline cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Excluir processo</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-red-800">Confirmar exclusão?</span>
              <button
                type="button"
                onClick={async () => {
                  await onDelete(legalCase.id);
                  onClose();
                }}
                className="px-2.5 py-1 text-xs font-medium text-white bg-red-700 hover:bg-red-800 cursor-pointer"
              >
                Excluir
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
}
