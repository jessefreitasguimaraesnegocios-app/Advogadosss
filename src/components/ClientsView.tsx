import { useMemo, useState } from 'react';
import { Mail, MessageSquare, Plus, Search, Trash2, X } from 'lucide-react';
import { BRAZILIAN_UFS } from '../data/brazilianCourts';
import { buildMailtoUrl, buildWhatsAppUrl } from '../lib/formatters';
import type { Client, Lawyer, LegalCase } from '../types/legal';

interface ClientsViewProps {
  clients: Client[];
  lawyers: Lawyer[];
  cases: LegalCase[];
  onSaveClient: (data: Omit<Client, 'id' | 'ownerId'>, existingId?: string) => Promise<void>;
  onDeleteClient: (clientId: string) => Promise<void>;
}

export function ClientsView({ clients, lawyers, cases, onSaveClient, onDeleteClient }: ClientsViewProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [form, setForm] = useState({
    name: '',
    document: '',
    email: '',
    phone: '',
    city: '',
    state: 'SP',
    lawyerId: lawyers[0]?.id || '',
    notes: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.document.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q),
    );
  }, [clients, search]);

  const openNew = () => {
    setEditing(null);
    setForm({
      name: '',
      document: '',
      email: '',
      phone: '',
      city: '',
      state: 'SP',
      lawyerId: lawyers[0]?.id || '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (c: Client) => {
    setEditing(c);
    setForm({
      name: c.name,
      document: c.document,
      email: c.email,
      phone: c.phone,
      city: c.city,
      state: c.state,
      lawyerId: c.lawyerId,
      notes: c.notes,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    await onSaveClient(form, editing?.id);
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente, CPF/CNPJ, cidade..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
          />
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Novo cliente</span>
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 p-10 text-center">
          <p className="text-sm font-medium text-slate-800">Nenhum cliente cadastrado.</p>
          <p className="text-xs text-slate-500 mt-1">Adicione clientes para vincular processos e enviar avisos automáticos.</p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 font-medium bg-[#F8F9FB]">
                <th className="py-3 px-5">Cliente / Documento</th>
                <th className="py-3 px-4">Contato</th>
                <th className="py-3 px-4">Localidade</th>
                <th className="py-3 px-4">Advogado</th>
                <th className="py-3 px-4 text-right">Processos</th>
                <th className="py-3 px-5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((c) => {
                const lawyer = lawyers.find((l) => l.id === c.lawyerId);
                const linkedCases = cases.filter((p) => p.clientId === c.id || p.clientName === c.name);
                return (
                  <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-5">
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="font-semibold text-[#0F172A] hover:text-[#1E3A5F] text-left cursor-pointer"
                      >
                        {c.name}
                      </button>
                      <p className="font-mono text-slate-500 mt-0.5">{c.document || '—'}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-mono text-slate-700">{c.phone || '—'}</p>
                      <p className="text-slate-500 mt-0.5">{c.email || '—'}</p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                      {c.city ? `${c.city}/${c.state}` : c.state || '—'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                      {lawyer?.name || '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0F172A]">
                      {linkedCases.length}
                    </td>
                    <td className="py-3 px-5">
                      <div className="flex items-center justify-end gap-2">
                        {c.phone && (
                          <a
                            href={buildWhatsAppUrl(c.phone, `Olá ${c.name}, aqui é do escritório jurídico. Segue atualização do seu atendimento.`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="WhatsApp"
                            className="p-1.5 text-[#166534] border border-[#BBF7D0] bg-[#F0FDF4] hover:bg-[#DCFCE7]"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {c.email && (
                          <a
                            href={buildMailtoUrl(c.email, 'Atualização do seu processo', `Prezado(a) ${c.name},\n\n`)}
                            title="E-mail"
                            className="p-1.5 text-slate-600 border border-slate-300 hover:bg-slate-100"
                          >
                            <Mail className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteClient(c.id)}
                          title="Excluir cliente"
                          className="p-1.5 text-slate-400 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 w-full max-w-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                {editing ? 'Editar cliente' : 'Cadastrar cliente'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-900 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">Nome / Razão Social *</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 border border-slate-300" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">CPF / CNPJ</label>
                <input value={form.document} onChange={(e) => setForm({ ...form, document: e.target.value })} className="w-full px-3 py-2 font-mono border border-slate-300" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">WhatsApp / Telefone</label>
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="(11) 99999-9999" className="w-full px-3 py-2 font-mono border border-slate-300" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">E-mail</label>
                <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 border border-slate-300" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Cidade</label>
                <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full px-3 py-2 border border-slate-300" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">UF</label>
                <select value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="w-full px-3 py-2 bg-white border border-slate-300">
                  {BRAZILIAN_UFS.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">Advogado responsável</label>
                <select value={form.lawyerId} onChange={(e) => setForm({ ...form, lawyerId: e.target.value })} className="w-full px-3 py-2 bg-white border border-slate-300">
                  <option value="">Sem vínculo</option>
                  {lawyers.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">Preferências de atendimento / notas</label>
                <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full px-3 py-2 border border-slate-300" />
              </div>
            </div>
            <div className="px-6 py-3 border-t border-slate-200 flex justify-end gap-2 bg-[#F8F9FB]">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3 py-1.5 text-xs text-slate-600 cursor-pointer">Cancelar</button>
              <button type="submit" className="px-4 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] cursor-pointer">Salvar cliente</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
