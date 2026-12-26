import { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  ExternalLink,
  Loader2,
  Printer,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { Lawyer, LegalCase, LegalPiece, Movement } from '../types/legal';

interface AiStudioViewProps {
  cases: LegalCase[];
  movements: Movement[];
  lawyers: Lawyer[];
  pieces: LegalPiece[];
  preselectedCase?: LegalCase | null;
  onSavePiece: (data: Omit<LegalPiece, 'id' | 'ownerId'>, existingId?: string) => Promise<void>;
  onDeletePiece: (pieceId: string) => Promise<void>;
  onToast: (msg: string) => void;
}

const PIECE_TYPES = [
  'Petição Inicial',
  'Contestação',
  'Réplica à Contestação',
  'Manifestação de Celeridade (+50 dias)',
  'Agravo de Instrumento',
  'Apelação Cível',
  'Embargos de Declaração',
  'Cumprimento de Sentença',
  'Notificação Extrajudicial',
  'Procuração Ad Judicia',
];

export function AiStudioView({
  cases,
  movements,
  lawyers,
  pieces,
  preselectedCase,
  onSavePiece,
  onDeletePiece,
  onToast,
}: AiStudioViewProps) {
  const [selectedCaseId, setSelectedCaseId] = useState(preselectedCase?.id || cases[0]?.id || '');
  const [pieceType, setPieceType] = useState(PIECE_TYPES[0]);
  const [instructions, setInstructions] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [status, setStatus] = useState<LegalPiece['status']>('Rascunho');
  const [editingPieceId, setEditingPieceId] = useState<string | undefined>(undefined);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (preselectedCase) {
      setSelectedCaseId(preselectedCase.id);
    }
  }, [preselectedCase]);

  const activeCase = useMemo(
    () => cases.find((c) => c.id === selectedCaseId) || null,
    [cases, selectedCaseId],
  );

  const historicalSummary = useMemo(() => {
    const finalized = cases.filter((c) => c.status === 'Finalizado' || c.outcome !== 'Em Aberto');
    if (finalized.length === 0) return 'Escritório sem processos finalizados registrados ainda.';
    const favorable = finalized.filter((c) =>
      ['Procedente', 'Parcialmente Procedente', 'Acordo'].includes(c.outcome),
    );
    const rate = Math.round((favorable.length / finalized.length) * 100);
    return `Base histórica do escritório: ${finalized.length} caso(s) concluído(s), taxa favorável/acordo de ${rate}%. Casos: ${finalized
      .slice(0, 5)
      .map((c) => `${c.subject || c.caseClass} (${c.tribunal}: ${c.outcome})`)
      .join('; ')}.`;
  }, [cases]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const lawyer = lawyers.find((l) => l.id === activeCase?.lawyerId) || lawyers[0];
      const caseMovs = activeCase
        ? movements
            .filter((m) => m.caseId === activeCase.id)
            .slice(0, 5)
            .map((m) => `[${m.date}] ${m.title}: ${m.aiSummary || m.rawText.slice(0, 260)}`)
        : [];
      const resp = await fetch('/api/ai/draft-piece', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pieceType,
          cnjNumber: activeCase?.cnjNumber,
          uf: activeCase?.uf,
          tribunal: activeCase?.tribunal,
          courtUnit: activeCase?.courtUnit,
          judgeName: activeCase?.judgeName,
          caseClass: activeCase?.caseClass,
          subject: activeCase?.subject,
          claimValue: activeCase?.claimValue,
          clientName: activeCase?.clientName,
          opposingParty: activeCase?.opposingParty,
          lawyerName: lawyer?.name || activeCase?.lawyerName,
          lawyerOab: lawyer ? `${lawyer.oabNumber}/${lawyer.oabUf}` : undefined,
          recentMovements: caseMovs,
          historicalStats: historicalSummary,
          instructions,
        }),
      });
      const json = await resp.json();
      if (!resp.ok) {
        onToast(json.error || 'Falha ao gerar minuta com IA.');
        return;
      }
      setEditingPieceId(undefined);
      setTitle(json.title || `${pieceType} — ${activeCase?.cnjNumber || 'Minuta'}`);
      setContent(json.content || '');
      setStatus('Rascunho');
      onToast('Minuta elaborada. Revise os campos entre colchetes antes de protocolar.');
    } catch {
      onToast('Erro de conexão ao gerar peça com IA.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!content.trim()) return;
    setSaving(true);
    try {
      await onSavePiece(
        {
          caseId: activeCase?.id || '',
          cnjNumber: activeCase?.cnjNumber || '',
          pieceType,
          title: title.trim() || `${pieceType} — ${activeCase?.cnjNumber || 'Minuta'}`,
          content,
          instructions,
          status,
        },
        editingPieceId,
      );
      onToast('Peça salva no acervo do escritório.');
    } finally {
      setSaving(false);
    }
  };

  const loadPiece = (p: LegalPiece) => {
    setEditingPieceId(p.id);
    setSelectedCaseId(p.caseId);
    setPieceType(p.pieceType);
    setTitle(p.title);
    setContent(p.content);
    setInstructions(p.instructions);
    setStatus(p.status);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left configuration & library */}
      <div className="lg:col-span-4 space-y-6 no-print">
        <section className="bg-white border border-slate-200 p-5 space-y-4 text-xs">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#0F172A]">Estúdio de peças IA</h2>
            <p className="text-slate-500 mt-1">
              Gera minutas fundamentadas nos fatos do processo, movimentações recentes e histórico do escritório.
            </p>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Processo base</label>
            <select
              value={selectedCaseId}
              onChange={(e) => setSelectedCaseId(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300"
            >
              <option value="">Sem vínculo (nova petição)</option>
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.cnjNumber} — {c.clientName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Tipo de peça jurídica</label>
            <select
              value={pieceType}
              onChange={(e) => setPieceType(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300"
            >
              {PIECE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Teses e instruções do advogado</label>
            <textarea
              rows={4}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Ex.: Requerer inversão do ônus da prova, tutela de urgência e citar tentativas prévias de acordo..."
              className="w-full px-3 py-2 border border-slate-300 leading-relaxed"
            />
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed bg-[#F8F9FB] border border-slate-200 p-3">
            {historicalSummary}
          </p>

          <button
            type="button"
            disabled={generating}
            onClick={handleGenerate}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] cursor-pointer disabled:opacity-60"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{generating ? 'Redigindo minuta...' : 'Gerar peça com IA'}</span>
          </button>
        </section>

        <section className="bg-white border border-slate-200">
          <div className="px-5 py-3 border-b border-slate-200 bg-[#F8F9FB]">
            <h3 className="text-xs font-semibold text-[#0F172A]">Acervo salvo ({pieces.length})</h3>
          </div>
          {pieces.length === 0 ? (
            <p className="p-4 text-xs text-slate-500">Nenhuma peça salva ainda.</p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {pieces.map((p) => (
                <div key={p.id} className="px-5 py-3 flex items-start justify-between gap-2 text-xs hover:bg-slate-50">
                  <button type="button" onClick={() => loadPiece(p)} className="text-left min-w-0 flex-1 cursor-pointer">
                    <p className="font-medium text-[#0F172A] truncate">{p.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{p.pieceType} · {p.status}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePiece(p.id)}
                    className="text-slate-400 hover:text-red-700 cursor-pointer shrink-0"
                    aria-label="Excluir peça"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Right editor & print view */}
      <div className="lg:col-span-8 bg-white border border-slate-200 flex flex-col min-h-[620px]">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 no-print">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título da minuta jurídica"
            className="flex-1 min-w-[200px] text-sm font-semibold text-[#0F172A] bg-transparent focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as LegalPiece['status'])}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300"
            >
              <option value="Rascunho">Rascunho</option>
              <option value="Revisada">Revisada</option>
              <option value="Protocolada">Protocolada</option>
            </select>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(content).catch(() => {});
                onToast('Minuta copiada.');
              }}
              disabled={!content}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-700 border border-slate-300 hover:bg-slate-50 cursor-pointer disabled:opacity-40"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copiar</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={!content}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-700 border border-slate-300 hover:bg-slate-50 cursor-pointer disabled:opacity-40"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!content || saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] cursor-pointer disabled:opacity-40"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Salvando...' : 'Salvar'}</span>
            </button>
            {activeCase && (
              <a
                href={activeCase.portalUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  navigator.clipboard?.writeText(content).catch(() => {});
                  onToast(`Abrindo ${activeCase.system} para protocolo.`);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1E3A5F] border border-[#1E3A5F] hover:bg-[#F0F4F8]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Protocolar</span>
              </a>
            )}
          </div>
        </div>

        <div className="flex-1 p-6">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="A minuta gerada pela inteligência artificial aparecerá aqui, pronta para revisão, edição, impressão em PDF ou protocolo no portal do tribunal."
            className="w-full h-full min-h-[520px] resize-none text-[13.5px] leading-[1.7] text-[#0F172A] font-serif focus:outline-none print-document"
          />
        </div>
      </div>
    </div>
  );
}
