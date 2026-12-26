import { useState } from 'react';
import { CheckSquare, ExternalLink, Plus, Square, Trash2, X } from 'lucide-react';
import { dateDaysAhead, formatDateBR } from '../lib/formatters';
import type { Lawyer, LegalCase, LegalTask, TaskCategory, TaskPriority, TaskStage } from '../types/legal';

interface SecretaryViewProps {
  tasks: LegalTask[];
  cases: LegalCase[];
  lawyers: Lawyer[];
  onSaveTask: (data: Omit<LegalTask, 'id' | 'ownerId'>, existingId?: string) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onToast: (msg: string) => void;
}

const STAGES: TaskStage[] = ['Abertura', 'Acompanhamento', 'Comunicação', 'Finalização'];
const CATEGORIES: TaskCategory[] = ['Protocolo', 'Prazo', 'Audiência', 'Ligação Gabinete', 'Cliente', 'Diligência', 'Encerramento'];

export function SecretaryView({
  tasks,
  cases,
  lawyers,
  onSaveTask,
  onDeleteTask,
  onToast,
}: SecretaryViewProps) {
  const [showCompleted, setShowCompleted] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    caseId: cases[0]?.id || '',
    title: '',
    category: 'Prazo' as TaskCategory,
    stage: 'Acompanhamento' as TaskStage,
    priority: 'Alta' as TaskPriority,
    dueDate: dateDaysAhead(5),
    assigneeLawyerId: lawyers[0]?.id || '',
    notes: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const c = cases.find((x) => x.id === form.caseId);
    await onSaveTask({
      caseId: c?.id || '',
      cnjNumber: c?.cnjNumber || '',
      title: form.title.trim(),
      category: form.category,
      stage: form.stage,
      priority: form.priority,
      dueDate: form.dueDate,
      assigneeLawyerId: form.assigneeLawyerId,
      courtActionUrl: c?.portalUrl || 'https://comunica.pje.jus.br',
      completed: false,
      notes: form.notes.trim(),
    });
    setModalOpen(false);
    setForm((prev) => ({ ...prev, title: '', notes: '' }));
    onToast('Tarefa adicionada à secretaria.');
  };

  const toggleDone = async (t: LegalTask) => {
    const { id, ownerId: _o, ...rest } = t;
    await onSaveTask({ ...rest, completed: !t.completed }, id);
  };

  const moveStage = async (t: LegalTask, nextStage: TaskStage) => {
    const { id, ownerId: _o, ...rest } = t;
    await onSaveTask({ ...rest, stage: nextStage }, id);
  };

  const executeInCourt = (t: LegalTask) => {
    const payload = [t.cnjNumber, t.title, t.notes].filter(Boolean).join(' — ');
    navigator.clipboard?.writeText(payload).catch(() => {});
    onToast('Dados copiados. Abrindo portal oficial do tribunal para protocolo/ação.');
    window.open(t.courtActionUrl || 'https://comunica.pje.jus.br', '_blank', 'noopener,noreferrer');
  };

  const visibleTasks = tasks
    .filter((t) => (showCompleted ? true : !t.completed))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#0F172A]">
            Secretaria e fluxo operacional
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Organize abertura, acompanhamento, comunicação e encerramento. Cada ação prepara os dados e
            abre diretamente o portal oficial (PJe, e-SAJ, eproc ou Projudi) para assinatura digital e protocolo.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={showCompleted}
              onChange={(e) => setShowCompleted(e.target.checked)}
              className="accent-[#1E3A5F]"
            />
            <span>Mostrar concluídas</span>
          </label>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nova tarefa</span>
          </button>
        </div>
      </div>

      {/* 4-Stage Pipeline */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
        {STAGES.map((stage) => {
          const items = visibleTasks.filter((t) => t.stage === stage);
          return (
            <section key={stage} className="bg-white border border-slate-200">
              <div className="px-4 py-3 border-b border-slate-200 bg-[#F8F9FB] flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#0F172A]">{stage}</h3>
                <span className="text-xs font-mono text-slate-500 tabular-nums">{items.length}</span>
              </div>
              <div className="divide-y divide-slate-100">
                {items.length === 0 ? (
                  <p className="p-4 text-xs text-slate-400">Sem itens nesta etapa.</p>
                ) : (
                  items.map((t) => {
                    const lawyer = lawyers.find((l) => l.id === t.assigneeLawyerId);
                    return (
                      <div key={t.id} className={`p-4 text-xs ${t.completed ? 'opacity-60' : ''}`}>
                        <div className="flex items-start gap-2">
                          <button
                            type="button"
                            onClick={() => toggleDone(t)}
                            className="mt-0.5 text-slate-500 hover:text-[#1E3A5F] cursor-pointer shrink-0"
                            aria-label="Alternar conclusão"
                          >
                            {t.completed ? (
                              <CheckSquare className="w-4 h-4 text-[#166534]" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>
                          <div className="min-w-0 flex-1">
                            <p className={`font-medium text-[#0F172A] leading-snug ${t.completed ? 'line-through' : ''}`}>
                              {t.title}
                            </p>
                            <p className="font-mono text-[11px] text-slate-500 mt-1 truncate">
                              {t.cnjNumber || 'Atividade interna'}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {t.category} ·{' '}
                              <span className={t.priority === 'Alta' ? 'text-[#B91C1C] font-semibold' : ''}>
                                {t.priority}
                              </span>{' '}
                              · <span className="font-mono">{formatDateBR(t.dueDate)}</span>
                            </p>
                            {lawyer && (
                              <p className="text-[11px] text-slate-400 mt-0.5">{lawyer.name}</p>
                            )}
                            {t.notes && (
                              <p className="text-[11px] text-slate-600 mt-1.5 leading-relaxed">{t.notes}</p>
                            )}
                          </div>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => executeInCourt(t)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1E3A5F] hover:underline cursor-pointer"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Ir ao portal</span>
                          </button>
                          <div className="flex items-center gap-1.5">
                            <select
                              aria-label="Mover etapa"
                              value={t.stage}
                              onChange={(e) => moveStage(t, e.target.value as TaskStage)}
                              className="text-[11px] border border-slate-200 bg-white px-1.5 py-0.5 text-slate-600"
                            >
                              {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                            </select>
                            <button
                              type="button"
                              onClick={() => onDeleteTask(t.id)}
                              className="text-slate-400 hover:text-red-700 cursor-pointer"
                              aria-label="Excluir tarefa"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 w-full max-w-md">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#0F172A]">Nova tarefa de secretaria</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-900 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Descrição da ação *</label>
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Ex.: Protocolar contestação no PJe" className="w-full px-3 py-2 border border-slate-300" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Processo vinculado</label>
                <select value={form.caseId} onChange={(e) => setForm({ ...form, caseId: e.target.value })} className="w-full px-3 py-2 bg-white border border-slate-300">
                  <option value="">Sem vínculo específico</option>
                  {cases.map((c) => <option key={c.id} value={c.id}>{c.cnjNumber} — {c.clientName}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Etapa</label>
                  <select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value as TaskStage })} className="w-full px-3 py-2 bg-white border border-slate-300">
                    {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Categoria</label>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as TaskCategory })} className="w-full px-3 py-2 bg-white border border-slate-300">
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Prioridade</label>
                  <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as TaskPriority })} className="w-full px-3 py-2 bg-white border border-slate-300">
                    <option value="Alta">Alta</option>
                    <option value="Média">Média</option>
                    <option value="Normal">Normal</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Vencimento</label>
                  <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="w-full px-3 py-2 font-mono border border-slate-300" />
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Responsável</label>
                <select value={form.assigneeLawyerId} onChange={(e) => setForm({ ...form, assigneeLawyerId: e.target.value })} className="w-full px-3 py-2 bg-white border border-slate-300">
                  <option value="">Equipe geral</option>
                  {lawyers.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Instruções</label>
                <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full px-3 py-2 border border-slate-300" />
              </div>
            </div>
            <div className="px-6 py-3 border-t border-slate-200 flex justify-end gap-2 bg-[#F8F9FB]">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3 py-1.5 text-xs text-slate-600 cursor-pointer">Cancelar</button>
              <button type="submit" className="px-4 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] cursor-pointer">Salvar tarefa</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
