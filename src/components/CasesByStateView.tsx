import { useMemo, useState } from 'react';
import { ExternalLink, Mail, Phone, Plus, Search, X } from 'lucide-react';
import { BRAZILIAN_UFS, getCourtByUf } from '../data/brazilianCourts';
import {
  buildMailtoUrl,
  daysSince,
  formatCurrency,
  formatDateBR,
  getStallTier,
} from '../lib/formatters';
import type { CaseStatus, Client, JudicialSystem, Lawyer, LegalCase } from '../types/legal';

interface CasesByStateViewProps {
  cases: LegalCase[];
  lawyers: Lawyer[];
  clients: Client[];
  onSelectCase: (c: LegalCase) => void;
  onCreateCase: (data: Omit<LegalCase, 'id' | 'ownerId'>) => Promise<void>;
  onOpenSync: () => void;
}

const SYSTEMS: JudicialSystem[] = ['PJe', 'e-SAJ', 'eproc', 'Projudi', 'Outro'];
const STATUSES: CaseStatus[] = ['Abertura', 'Em Andamento', 'Prazo Aberto', 'Concluso', 'Aguardando Decisão', 'Recurso', 'Finalizado'];

export function CasesByStateView({
  cases,
  lawyers,
  clients,
  onSelectCase,
  onCreateCase,
  onOpenSync,
}: CasesByStateViewProps) {
  const [search, setSearch] = useState('');
  const [selectedUf, setSelectedUf] = useState('ALL');
  const [selectedSystem, setSelectedSystem] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({
    cnjNumber: '',
    uf: 'SP',
    system: 'e-SAJ' as JudicialSystem,
    courtUnit: '',
    judgeName: '',
    courtPhone: '',
    courtEmail: '',
    caseClass: 'Procedimento Comum Cível',
    subject: '',
    claimValue: '0',
    instance: '1º Grau',
    status: 'Em Andamento' as CaseStatus,
    lawyerId: lawyers[0]?.id || '',
    clientId: clients[0]?.id || '',
    clientName: '',
    opposingParty: '',
    lastMovementDate: new Date().toISOString().slice(0, 10),
    lastMovementTitle: 'Distribuição / Abertura dos autos',
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const availableUfs = useMemo(() => {
    const s = new Set(cases.map((c) => c.uf));
    return Array.from(s).sort();
  }, [cases]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cases.filter((c) => {
      if (selectedUf !== 'ALL' && c.uf !== selectedUf) return false;
      if (selectedSystem !== 'ALL' && c.system !== selectedSystem) return false;
      if (selectedStatus !== 'ALL' && c.status !== selectedStatus) return false;
      if (!q) return true;
      return (
        c.cnjNumber.toLowerCase().includes(q) ||
        c.clientName.toLowerCase().includes(q) ||
        c.opposingParty.toLowerCase().includes(q) ||
        c.courtUnit.toLowerCase().includes(q) ||
        c.tribunal.toLowerCase().includes(q)
      );
    });
  }, [cases, search, selectedUf, selectedSystem, selectedStatus]);

  const groupedByUf = useMemo(() => {
    const map = new Map<string, LegalCase[]>();
    filtered.forEach((c) => {
      const list = map.get(c.uf) || [];
      list.push(c);
      map.set(c.uf, list);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filtered]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.cnjNumber.trim()) return;
    setSaving(true);
    try {
      const court = getCourtByUf(form.uf);
      const lawyer = lawyers.find((l) => l.id === form.lawyerId);
      const client = clients.find((c) => c.id === form.clientId);
      await onCreateCase({
        cnjNumber: form.cnjNumber.trim(),
        uf: form.uf,
        tribunal: court.tribunal,
        system: form.system,
        courtUnit: form.courtUnit.trim() || court.fullName,
        judgeName: form.judgeName.trim(),
        courtPhone: form.courtPhone.trim() || court.centralPhone,
        courtEmail: form.courtEmail.trim() || court.centralEmail,
        balcaoUrl: court.balcaoVirtualUrl,
        portalUrl: court.portalUrl,
        caseClass: form.caseClass.trim(),
        subject: form.subject.trim(),
        claimValue: Number(form.claimValue.replace(/[^\d.,]/g, '').replace(',', '.')) || 0,
        instance: form.instance,
        status: form.status,
        outcome: 'Em Aberto',
        lawyerId: lawyer?.id || '',
        lawyerName: lawyer?.name || '',
        clientId: client?.id || '',
        clientName: client?.name || form.clientName.trim() || 'Cliente',
        clientPhone: client?.phone || '',
        clientEmail: client?.email || '',
        opposingParty: form.opposingParty.trim() || 'Parte contrária',
        lastMovementDate: form.lastMovementDate,
        lastMovementTitle: form.lastMovementTitle.trim(),
        unnotifiedCount: 0,
        notes: form.notes.trim(),
      });
      setCreateOpen(false);
      setForm((prev) => ({ ...prev, cnjNumber: '', subject: '', opposingParty: '', notes: '' }));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar CNJ, cliente, vara..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
            />
          </div>
          <select
            value={selectedUf}
            onChange={(e) => setSelectedUf(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
          >
            <option value="ALL">Todos os estados</option>
            {availableUfs.map((u) => (
              <option key={u} value={u}>{u} — {getCourtByUf(u).tribunal}</option>
            ))}
          </select>
          <select
            value={selectedSystem}
            onChange={(e) => setSelectedSystem(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
          >
            <option value="ALL">Todos os sistemas</option>
            {SYSTEMS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
          >
            <option value="ALL">Todas as fases</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSync}
            className="px-3.5 py-2 text-xs font-medium text-[#1E3A5F] border border-[#1E3A5F] bg-white hover:bg-[#F0F4F8] whitespace-nowrap cursor-pointer"
          >
            Sincronizar OAB
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Novo processo</span>
          </button>
        </div>
      </div>

      {/* Interactive state filter bar */}
      {availableUfs.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setSelectedUf('ALL')}
            className={`px-3 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              selectedUf === 'ALL' ? 'bg-[#1E3A5F] text-white' : 'text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            Todos ({cases.length})
          </button>
          {availableUfs.map((uf) => {
            const count = cases.filter((c) => c.uf === uf).length;
            return (
              <button
                key={uf}
                type="button"
                onClick={() => setSelectedUf(uf)}
                className={`px-3 py-1 text-xs font-medium font-mono transition-colors cursor-pointer whitespace-nowrap ${
                  selectedUf === uf ? 'bg-[#1E3A5F] text-white' : 'text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {uf} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Grouped state tables */}
      {groupedByUf.length === 0 ? (
        <div className="bg-white border border-slate-200 p-10 text-center">
          <p className="text-sm font-medium text-slate-800">Nenhum processo encontrado com esses filtros.</p>
          <p className="text-xs text-slate-500 mt-1">
            Sincronize uma OAB ou cadastre manualmente seu primeiro processo.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByUf.map(([uf, list]) => {
            const court = getCourtByUf(uf);
            return (
              <section key={uf} className="bg-white border border-slate-200 overflow-hidden">
                <div className="px-5 py-3.5 bg-[#F8F9FB] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#0F172A]">
                      {court.stateName} ({uf}) — {court.tribunal}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {list.length} processo(s) · Sistema padrão {court.primarySystem} · Central {court.centralPhone}
                    </p>
                  </div>
                  <a
                    href={court.portalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap"
                  >
                    <span>Portal {court.tribunal}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 font-medium">
                        <th className="py-2.5 px-5 whitespace-nowrap">Processo / Vara</th>
                        <th className="py-2.5 px-4 whitespace-nowrap">Cliente / Parte</th>
                        <th className="py-2.5 px-4 whitespace-nowrap">Sistema · Fase</th>
                        <th className="py-2.5 px-4 whitespace-nowrap">Gabinete</th>
                        <th className="py-2.5 px-4 whitespace-nowrap text-right">Parado</th>
                        <th className="py-2.5 px-5 whitespace-nowrap text-right">Valor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {list.map((c) => {
                        const stalled = c.status === 'Finalizado' ? 0 : daysSince(c.lastMovementDate);
                        const tier = getStallTier(stalled);
                        return (
                          <tr
                            key={c.id}
                            onClick={() => onSelectCase(c)}
                            className="hover:bg-slate-50 cursor-pointer transition-colors"
                          >
                            <td className="py-3 px-5">
                              <p className="font-mono font-semibold text-[#0F172A] whitespace-nowrap">{c.cnjNumber}</p>
                              <p className="text-slate-500 mt-0.5 max-w-[260px] truncate">{c.courtUnit}</p>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-[#0F172A]">{c.clientName}</p>
                              <p className="text-slate-500 mt-0.5 truncate max-w-[220px]">
                                vs. {c.opposingParty}
                              </p>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <p className="font-medium text-[#0F172A]">{c.status}</p>
                              <p className="text-slate-500 mt-0.5">{c.system} · {c.lawyerName || 'Sem adv.'}</p>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center gap-2">
                                {c.courtPhone && (
                                  <a
                                    href={`tel:${c.courtPhone.replace(/[^\d+]/g, '')}`}
                                    title={`Ligar: ${c.courtPhone}`}
                                    className="inline-flex items-center gap-1 text-slate-600 hover:text-[#1E3A5F] font-mono"
                                  >
                                    <Phone className="w-3 h-3" />
                                    <span>{c.courtPhone}</span>
                                  </a>
                                )}
                                {c.courtEmail && (
                                  <a
                                    href={buildMailtoUrl(c.courtEmail, `Processo ${c.cnjNumber}`, '')}
                                    title={`E-mail: ${c.courtEmail}`}
                                    className="text-slate-500 hover:text-[#1E3A5F]"
                                  >
                                    <Mail className="w-3.5 h-3.5" />
                                  </a>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap font-mono tabular-nums">
                              {c.status === 'Finalizado' ? (
                                <span className="text-slate-400">Encerrado</span>
                              ) : (
                                <span className={stalled >= 50 ? 'text-[#B91C1C] font-semibold' : 'text-slate-600'}>
                                  {stalled}d {stalled >= 50 ? `· ${tier.label}` : ''}
                                </span>
                              )}
                              <p className="text-[11px] text-slate-400 mt-0.5">{formatDateBR(c.lastMovementDate)}</p>
                            </td>
                            <td className="py-3 px-5 text-right whitespace-nowrap font-mono tabular-nums text-[#0F172A]">
                              {formatCurrency(c.claimValue)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* New Case Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[#0F172A]">Cadastrar novo processo</h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="text-slate-400 hover:text-slate-900 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">Número CNJ *</label>
                <input
                  required
                  value={form.cnjNumber}
                  onChange={(e) => setForm({ ...form, cnjNumber: e.target.value })}
                  placeholder="0000000-00.2026.8.26.0100"
                  className="w-full px-3 py-2 font-mono border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Estado (UF)</label>
                <select
                  value={form.uf}
                  onChange={(e) => {
                    const uf = e.target.value;
                    const court = getCourtByUf(uf);
                    setForm({ ...form, uf, system: court.primarySystem, courtPhone: court.centralPhone, courtEmail: court.centralEmail });
                  }}
                  className="w-full px-3 py-2 bg-white border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
                >
                  {BRAZILIAN_UFS.map((u) => <option key={u} value={u}>{u} — {getCourtByUf(u).tribunal}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Sistema do tribunal</label>
                <select
                  value={form.system}
                  onChange={(e) => setForm({ ...form, system: e.target.value as JudicialSystem })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
                >
                  {SYSTEMS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">Vara / Câmara / Juizado</label>
                <input
                  value={form.courtUnit}
                  onChange={(e) => setForm({ ...form, courtUnit: e.target.value })}
                  placeholder="Ex.: 10ª Vara Cível da Comarca da Capital"
                  className="w-full px-3 py-2 border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Telefone do gabinete</label>
                <input
                  value={form.courtPhone}
                  onChange={(e) => setForm({ ...form, courtPhone: e.target.value })}
                  placeholder="(11) 3489-0000"
                  className="w-full px-3 py-2 font-mono border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">E-mail do gabinete / vara</label>
                <input
                  value={form.courtEmail}
                  onChange={(e) => setForm({ ...form, courtEmail: e.target.value })}
                  placeholder="vara@tj.jus.br"
                  className="w-full px-3 py-2 border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Cliente</label>
                {clients.length > 0 ? (
                  <select
                    value={form.clientId}
                    onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
                  >
                    {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                ) : (
                  <input
                    value={form.clientName}
                    onChange={(e) => setForm({ ...form, clientName: e.target.value })}
                    placeholder="Nome do cliente"
                    className="w-full px-3 py-2 border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
                  />
                )}
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Parte contrária</label>
                <input
                  value={form.opposingParty}
                  onChange={(e) => setForm({ ...form, opposingParty: e.target.value })}
                  placeholder="Nome do réu/autor contrário"
                  className="w-full px-3 py-2 border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Advogado responsável</label>
                <select
                  value={form.lawyerId}
                  onChange={(e) => setForm({ ...form, lawyerId: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
                >
                  <option value="">Sem vínculo</option>
                  {lawyers.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Valor da causa (R$)</label>
                <input
                  value={form.claimValue}
                  onChange={(e) => setForm({ ...form, claimValue: e.target.value })}
                  placeholder="50000"
                  className="w-full px-3 py-2 font-mono border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Assunto</label>
                <input
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  placeholder="Ex.: Rescisão Contratual"
                  className="w-full px-3 py-2 border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Data da última movimentação</label>
                <input
                  type="date"
                  value={form.lastMovementDate}
                  onChange={(e) => setForm({ ...form, lastMovementDate: e.target.value })}
                  className="w-full px-3 py-2 font-mono border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-2 bg-[#F8F9FB]">
              <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 text-xs text-slate-600 cursor-pointer">
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Salvando...' : 'Salvar processo'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
