import { useState } from 'react';
import { CheckSquare, Download, Loader2, Search, Square, X } from 'lucide-react';
import { BRAZILIAN_UFS } from '../data/brazilianCourts';
import { dateDaysAgo, formatDateBR } from '../lib/formatters';
import type { DjenItem, Lawyer } from '../types/legal';

interface OabSyncModalProps {
  open: boolean;
  onClose: () => void;
  defaultOab?: string;
  defaultUf?: string;
  lawyers: Lawyer[];
  onImport: (items: DjenItem[], lawyer: Lawyer | null, uf: string, oab: string) => Promise<void>;
  onLoadExample: (oab: string, uf: string) => Promise<void>;
}

export function OabSyncModal({
  open,
  onClose,
  defaultOab = '',
  defaultUf = 'SP',
  lawyers,
  onImport,
  onLoadExample,
}: OabSyncModalProps) {
  const [oabNumber, setOabNumber] = useState(defaultOab);
  const [uf, setUf] = useState(defaultUf || 'SP');
  const [dataInicio, setDataInicio] = useState(dateDaysAgo(45));
  const [dataFim, setDataFim] = useState(new Date().toISOString().slice(0, 10));
  const [selectedLawyerId, setSelectedLawyerId] = useState(lawyers[0]?.id || '');
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<DjenItem[] | null>(null);
  const [totalFound, setTotalFound] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  if (!open) return null;

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = oabNumber.replace(/\D/g, '');
    if (!digits) {
      setError('Digite o número da OAB (apenas dígitos).');
      return;
    }
    setLoading(true);
    setError(null);
    setResults(null);
    try {
      const qs = new URLSearchParams({
        numeroOab: digits,
        ufOab: uf,
        dataInicio,
        dataFim,
        itensPorPagina: '50',
      });
      const resp = await fetch(`/api/oab/sync?${qs.toString()}`);
      const json = await resp.json();
      if (!resp.ok) {
        setError(json.error || 'Falha ao consultar a API oficial do DJEN/CNJ.');
        return;
      }
      const items: DjenItem[] = Array.isArray(json.items) ? json.items : [];
      setResults(items);
      setTotalFound(json.totalFound || items.length);
      setSelectedIds(new Set(items.slice(0, 15).map((i) => i.id)));
    } catch {
      setError('Erro de conexão ao consultar o servidor.');
    } finally {
      setLoading(false);
    }
  };

  const toggleItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleImportSelected = async () => {
    if (!results) return;
    const picked = results.filter((it) => selectedIds.has(it.id));
    if (picked.length === 0) return;
    setImporting(true);
    setError(null);
    try {
      const lawyer = lawyers.find((l) => l.id === selectedLawyerId) || null;
      await onImport(picked, lawyer, uf, oabNumber.replace(/\D/g, ''));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao importar publicações.');
    } finally {
      setImporting(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    setError(null);
    try {
      await onLoadExample(oabNumber.replace(/\D/g, '') || '318492', uf);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar a carteira de exemplo.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#0F172A]">
              Sincronizar processos pela OAB
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Consulta oficial ao Diário de Justiça Eletrônico Nacional (DJEN / Comunica PJe — CNJ)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 text-slate-400 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSearch} className="px-6 py-5 border-b border-slate-200 bg-[#F8F9FB] shrink-0">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1">Número da OAB</label>
              <input
                type="text"
                value={oabNumber}
                onChange={(e) => setOabNumber(e.target.value)}
                placeholder="Ex.: 123456"
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">UF Seccional</label>
              <select
                value={uf}
                onChange={(e) => setUf(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
              >
                {BRAZILIAN_UFS.map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">De</label>
              <input
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Até</label>
              <input
                type="date"
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
                className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
            <div className="sm:col-span-3 flex items-end">
              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                <span>{loading ? 'Buscando...' : 'Buscar no CNJ'}</span>
              </button>
            </div>
          </div>

          {lawyers.length > 0 && (
            <div className="mt-3 flex items-center gap-3 text-xs text-slate-600">
              <span>Vincular importações ao advogado:</span>
              <select
                value={selectedLawyerId}
                onChange={(e) => setSelectedLawyerId(e.target.value)}
                className="px-2.5 py-1 bg-white border border-slate-300 text-xs focus:outline-none focus:border-[#1E3A5F]"
              >
                {lawyers.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} (OAB {l.oabNumber}/{l.oabUf})
                  </option>
                ))}
              </select>
            </div>
          )}
        </form>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {error && (
            <div className="mb-4 px-4 py-3 text-sm text-red-800 bg-red-50 border border-red-200">
              {error}
            </div>
          )}

          {results === null && !loading && (
            <div className="py-6 text-center max-w-md mx-auto">
              <p className="text-sm text-slate-700 font-medium">
                Consulte publicações reais e intimações vinculadas à sua OAB.
              </p>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                O sistema consulta diretamente a API pública do DJEN/CNJ, agrupa cada processo por
                estado e vincula telefone, e-mail e Balcão Virtual do tribunal correspondente.
              </p>
              <div className="mt-6 pt-5 border-t border-slate-200">
                <p className="text-xs text-slate-500 mb-3">
                  Quer testar todos os recursos agora com uma carteira realista de múltiplos estados?
                </p>
                <button
                  type="button"
                  onClick={handleSeed}
                  disabled={seeding}
                  className="px-4 py-2 text-xs font-medium text-[#1E3A5F] border border-[#1E3A5F] hover:bg-[#1E3A5F] hover:text-white transition-colors cursor-pointer disabled:opacity-60"
                >
                  {seeding ? 'Carregando carteira...' : 'Carregar carteira de exemplo (6 processos)'}
                </button>
              </div>
            </div>
          )}

          {results !== null && results.length === 0 && (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-slate-800">
                Nenhuma comunicação encontrada no DJEN para OAB {oabNumber}/{uf} nesse período.
              </p>
              <p className="text-xs text-slate-500 mt-2">
                Amplie o intervalo de datas acima ou verifique se a OAB está correta.
              </p>
            </div>
          )}

          {results !== null && results.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs text-slate-600 tabular-nums">
                  {totalFound} comunicação(ões) oficial(is) encontrada(s) · {selectedIds.size} selecionada(s)
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedIds.size === results.length) {
                      setSelectedIds(new Set());
                    } else {
                      setSelectedIds(new Set(results.map((r) => r.id)));
                    }
                  }}
                  className="text-xs font-medium text-[#1E3A5F] hover:underline cursor-pointer"
                >
                  {selectedIds.size === results.length ? 'Desmarcar todas' : 'Selecionar todas'}
                </button>
              </div>

              <div className="divide-y divide-slate-200 border border-slate-200">
                {results.map((item) => {
                  const checked = selectedIds.has(item.id);
                  return (
                    <div
                      key={item.id}
                      onClick={() => toggleItem(item.id)}
                      className={`p-3.5 flex items-start gap-3 cursor-pointer transition-colors ${
                        checked ? 'bg-[#F0F4F8]' : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-[#1E3A5F] shrink-0 mt-0.5" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          <span className="font-mono font-semibold text-[#0F172A]">
                            {item.numeroProcessoMascara || item.numeroProcesso}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="font-medium text-[#1E3A5F]">{item.siglaTribunal}</span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="text-slate-500 font-mono">
                            {formatDateBR(item.dataDisponibilizacao)}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="text-slate-600">{item.tipoComunicacao}</span>
                        </div>
                        <p className="text-xs font-medium text-slate-700 mt-1">{item.nomeOrgao}</p>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2">{item.texto}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0 bg-white">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            Fechar
          </button>
          {results && results.length > 0 && (
            <button
              type="button"
              disabled={importing || selectedIds.size === 0}
              onClick={handleImportSelected}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{importing ? 'Importando...' : `Importar ${selectedIds.size} item(ns)`}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
