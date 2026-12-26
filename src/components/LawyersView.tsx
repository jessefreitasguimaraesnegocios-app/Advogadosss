import { useState } from 'react';
import { Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { BRAZILIAN_UFS } from '../data/brazilianCourts';
import { daysSince } from '../lib/formatters';
import type { Lawyer, LegalCase } from '../types/legal';

interface LawyersViewProps {
  lawyers: Lawyer[];
  cases: LegalCase[];
  onSaveLawyer: (data: Omit<Lawyer, 'id' | 'ownerId'>, existingId?: string) => Promise<void>;
  onDeleteLawyer: (lawyerId: string) => Promise<void>;
  onSyncForLawyer: (oab: string, uf: string) => void;
}

export function LawyersView({
  lawyers,
  cases,
  onSaveLawyer,
  onDeleteLawyer,
  onSyncForLawyer,
}: LawyersViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Lawyer | null>(null);
  const [form, setForm] = useState({
    name: '',
    oabNumber: '',
    oabUf: 'SP',
    extraUfsText: '',
    specialty: '',
    email: '',
    phone: '',
  });

  const openNew = () => {
    setEditing(null);
    setForm({ name: '', oabNumber: '', oabUf: 'SP', extraUfsText: '', specialty: '', email: '', phone: '' });
    setModalOpen(true);
  };

  const openEdit = (l: Lawyer) => {
    setEditing(l);
    setForm({
      name: l.name,
      oabNumber: l.oabNumber,
      oabUf: l.oabUf,
      extraUfsText: (l.extraUfs || []).join(', '),
      specialty: l.specialty,
      email: l.email,
      phone: l.phone,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.oabNumber.trim()) return;
    const extraUfs = form.extraUfsText
      .split(/[,;\s]+/)
      .map((s) => s.trim().toUpperCase())
      .filter((s) => s.length === 2);
    await onSaveLawyer(
      {
        name: form.name.trim(),
        oabNumber: form.oabNumber.trim(),
        oabUf: form.oabUf,
        extraUfs,
        specialty: form.specialty.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
      },
      editing?.id,
    );
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-slate-600">
            Gerencie toda a equipe jurídica. Cada advogado mantém sua própria OAB, seccionais suplementares e carteira de processos.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Adicionar advogado</span>
        </button>
      </div>

      {lawyers.length === 0 ? (
        <div className="bg-white border border-slate-200 p-10 text-center">
          <p className="text-sm font-medium text-slate-800">Nenhum advogado cadastrado.</p>
          <p className="text-xs text-slate-500 mt-1">Cadastre os advogados e suas OABs para sincronizar e separar cada carteira.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {lawyers.map((l) => {
            const myCases = cases.filter((c) => c.lawyerId === l.id);
            const active = myCases.filter((c) => c.status !== 'Finalizado');
            const stalled = active.filter((c) => daysSince(c.lastMovementDate) >= 50);
            return (
              <article key={l.id} className="bg-white border border-slate-200 p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <button
                        type="button"
                        onClick={() => openEdit(l)}
                        className="font-display text-lg font-semibold text-[#0F172A] hover:text-[#1E3A5F] text-left cursor-pointer"
                      >
                        {l.name}
                      </button>
                      <p className="font-mono text-xs font-medium text-[#1E3A5F] mt-0.5">
                        OAB {l.oabNumber}/{l.oabUf}
                        {l.extraUfs?.length ? ` · Supl.: ${l.extraUfs.join(', ')}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteLawyer(l.id)}
                      title="Remover advogado"
                      className="text-slate-400 hover:text-red-700 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 mt-2">{l.specialty || 'Atuação geral'}</p>
                  <p className="text-xs text-slate-500 mt-1 font-mono">{l.email || '—'}</p>
                  <p className="text-xs text-slate-500 font-mono">{l.phone || '—'}</p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-200">
                  <div className="flex items-center justify-between text-xs tabular-nums mb-3">
                    <span className="text-slate-600">
                      <strong className="text-[#0F172A] font-mono">{active.length}</strong> ativo(s)
                    </span>
                    <span className={stalled.length > 0 ? 'text-[#B91C1C] font-medium' : 'text-slate-500'}>
                      <strong className="font-mono">{stalled.length}</strong> parado(s) +50d
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSyncForLawyer(l.oabNumber, l.oabUf)}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#1E3A5F] border border-[#1E3A5F] hover:bg-[#1E3A5F] hover:text-white transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Sincronizar OAB {l.oabNumber}/{l.oabUf}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 w-full max-w-md">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                {editing ? 'Editar advogado' : 'Adicionar advogado'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-900 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Nome completo *</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex.: Dra. Ana Beatriz" className="w-full px-3 py-2 border border-slate-300" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block font-medium text-slate-700 mb-1">Número OAB *</label>
                  <input required value={form.oabNumber} onChange={(e) => setForm({ ...form, oabNumber: e.target.value })} placeholder="318492" className="w-full px-3 py-2 font-mono border border-slate-300" />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">UF</label>
                  <select value={form.oabUf} onChange={(e) => setForm({ ...form, oabUf: e.target.value })} className="w-full px-3 py-2 bg-white border border-slate-300">
                    {BRAZILIAN_UFS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Seccionais suplementares (separadas por vírgula)</label>
                <input value={form.extraUfsText} onChange={(e) => setForm({ ...form, extraUfsText: e.target.value })} placeholder="RJ, MG, DF" className="w-full px-3 py-2 font-mono border border-slate-300" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Área de atuação</label>
                <input value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} placeholder="Ex.: Cível e Empresarial" className="w-full px-3 py-2 border border-slate-300" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">E-mail</label>
                  <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 border border-slate-300" />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Telefone</label>
                  <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 font-mono border border-slate-300" />
                </div>
              </div>
            </div>
            <div className="px-6 py-3 border-t border-slate-200 flex justify-end gap-2 bg-[#F8F9FB]">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3 py-1.5 text-xs text-slate-600 cursor-pointer">Cancelar</button>
              <button type="submit" className="px-4 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] cursor-pointer">Salvar</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
