import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Menu, RefreshCw } from 'lucide-react';
import { AiStudioView } from './components/AiStudioView';
import { AnalyticsView } from './components/AnalyticsView';
import { CaseDetailDrawer } from './components/CaseDetailDrawer';
import { CasesByStateView } from './components/CasesByStateView';
import { ClientsView } from './components/ClientsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LawyersView } from './components/LawyersView';
import { LoginScreen } from './components/LoginScreen';
import { MovementsView } from './components/MovementsView';
import { OabSyncModal } from './components/OabSyncModal';
import { OverviewView } from './components/OverviewView';
import { SecretaryView } from './components/SecretaryView';
import { Sidebar } from './components/Sidebar';
import { StalledCasesView } from './components/StalledCasesView';
import { TribunalsView } from './components/TribunalsView';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  createCallLog,
  createMovement,
  ensureFirmProfile,
  fetchFirmWorkspaceData,
  importDjenItems,
  markMovementNotified,
  removeCase,
  removeClient,
  removeLawyer,
  removePiece,
  removeTask,
  saveCase,
  saveClient,
  saveLawyer,
  savePiece,
  saveTask,
  seedExampleFirmPortfolio,
  updateFirmProfile,
  updateMovementDrafts,
} from './lib/firestoreRepo';
import { daysSince } from './lib/formatters';
import type {
  ActiveRoute,
  CallLog,
  Client,
  DjenItem,
  FirmProfile,
  Lawyer,
  LegalCase,
  LegalPiece,
  LegalTask,
  Movement,
} from './types/legal';

const ROUTE_TITLES: Record<ActiveRoute, string> = {
  overview: 'Visão Geral',
  cases: 'Processos por Estado',
  stalled: 'Parados há +50 dias',
  movements: 'Movimentações e Avisos',
  secretary: 'Secretaria e Prazos',
  clients: 'Clientes',
  lawyers: 'Advogados e OAB',
  tribunals: 'Portais e Tribunais',
  'ai-studio': 'Peças com IA',
  analytics: 'Relatórios e Previsibilidade',
};

function PautaWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [firm, setFirm] = useState<FirmProfile | null>(null);
  const [lawyers, setLawyers] = useState<Lawyer[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [cases, setCases] = useState<LegalCase[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [tasks, setTasks] = useState<LegalTask[]>([]);
  const [callLogs, setCallLogs] = useState<CallLog[]>([]);
  const [pieces, setPieces] = useState<LegalPiece[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  const [activeRoute, setActiveRoute] = useState<ActiveRoute>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalLawyerFilter, setGlobalLawyerFilter] = useState<string>('ALL');
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [syncPreset, setSyncPreset] = useState<{ oab: string; uf: string }>({ oab: '', uf: 'SP' });
  const [selectedCase, setSelectedCase] = useState<LegalCase | null>(null);
  const [focusMovementCaseId, setFocusMovementCaseId] = useState<string | null>(null);
  const [aiPreselectedCase, setAiPreselectedCase] = useState<LegalCase | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 4000);
  }, []);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadWorkspace = useCallback(async (uid: string, displayName: string) => {
    setDataLoading(true);
    try {
      const profile = await ensureFirmProfile(uid, displayName);
      setFirm(profile);
      setSyncPreset({ oab: profile.defaultOab || '', uf: profile.defaultUf || 'SP' });
      const data = await fetchFirmWorkspaceData(uid);
      setLawyers(data.lawyers);
      setClients(data.clients);
      setCases(data.cases);
      setMovements(data.movements);
      setTasks(data.tasks);
      setCallLogs(data.callLogs);
      setPieces(data.pieces);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao carregar dados do escritório.');
    } finally {
      setDataLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (authReady && user) {
      loadWorkspace(user.uid, user.displayName || 'Meu Escritório Jurídico');
    }
  }, [authReady, user, loadWorkspace]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao autenticar com Google.';
      setAuthError(msg);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setFirm(null);
    setLawyers([]);
    setClients([]);
    setCases([]);
    setMovements([]);
    setTasks([]);
    setCallLogs([]);
    setPieces([]);
  };

  // Global lawyer-scoped slices
  const scopedCases = useMemo(() => {
    if (globalLawyerFilter === 'ALL') return cases;
    return cases.filter((c) => c.lawyerId === globalLawyerFilter);
  }, [cases, globalLawyerFilter]);

  const scopedCaseIds = useMemo(() => new Set(scopedCases.map((c) => c.id)), [scopedCases]);

  const scopedMovements = useMemo(() => {
    if (globalLawyerFilter === 'ALL') return movements;
    return movements.filter((m) => scopedCaseIds.has(m.caseId));
  }, [movements, scopedCaseIds, globalLawyerFilter]);

  const scopedTasks = useMemo(() => {
    if (globalLawyerFilter === 'ALL') return tasks;
    return tasks.filter((t) => !t.assigneeLawyerId || t.assigneeLawyerId === globalLawyerFilter);
  }, [tasks, globalLawyerFilter]);

  const counts = useMemo(() => {
    const active = scopedCases.filter((c) => c.status !== 'Finalizado');
    const stalled = active.filter((c) => daysSince(c.lastMovementDate) >= 50).length;
    const unnotified = scopedMovements.filter((m) => !m.clientNotified).length;
    const pendingTasks = scopedTasks.filter((t) => !t.completed).length;
    return { cases: active.length, stalled, unnotified, pendingTasks };
  }, [scopedCases, scopedMovements, scopedTasks]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FB]">
        <p className="font-display text-xl text-slate-700">Carregando Pauta...</p>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen onSignIn={handleSignIn} error={authError} />;
  }

  const firmId = user.uid;

  const handleLoadExample = async (oab = '', uf = 'SP') => {
    await seedExampleFirmPortfolio(firmId, oab || firm?.defaultOab || '318492', uf || firm?.defaultUf || 'SP');
    await loadWorkspace(firmId, user.displayName || 'Meu Escritório Jurídico');
    showToast('Carteira de exemplo carregada com sucesso.');
  };

  const handleImportDjen = async (items: DjenItem[], lawyer: Lawyer | null, uf: string, oab: string) => {
    if (firm && (!firm.defaultOab || firm.defaultOab !== oab)) {
      await updateFirmProfile(firmId, firm, { defaultOab: oab, defaultUf: uf });
      setFirm({ ...firm, defaultOab: oab, defaultUf: uf });
    }
    const { createdCases, createdMovements } = await importDjenItems(firmId, items, lawyer, cases, uf);
    setCases((prev) => [...createdCases, ...prev]);
    setMovements((prev) => [...createdMovements, ...prev]);
    showToast(`${createdCases.length} novo(s) processo(s) e ${createdMovements.length} movimentação(ões) importadas do DJEN.`);
    setActiveRoute('movements');
  };

  return (
    <div className="min-h-screen flex bg-[#F8F9FB]">
      <Sidebar
        activeRoute={activeRoute}
        onSelect={(r) => {
          setActiveRoute(r);
          if (r !== 'movements') setFocusMovementCaseId(null);
        }}
        userEmail={user.email || ''}
        firmName={firm?.name || 'Escritório Jurídico'}
        counts={counts}
        onSignOut={handleSignOut}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu"
              className="lg:hidden p-1.5 text-slate-600 hover:text-[#0F172A] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-lg sm:text-xl font-semibold text-[#0F172A] truncate">
              {ROUTE_TITLES[activeRoute]}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {lawyers.length > 0 && (
              <select
                aria-label="Filtrar por advogado"
                value={globalLawyerFilter}
                onChange={(e) => setGlobalLawyerFilter(e.target.value)}
                className="hidden sm:block px-3 py-1.5 text-xs bg-white border border-slate-300 text-slate-700 focus:outline-none focus:border-[#1E3A5F] max-w-[200px]"
              >
                <option value="ALL">Todos os advogados</option>
                {lawyers.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => {
                setSyncPreset({ oab: firm?.defaultOab || lawyers[0]?.oabNumber || '', uf: firm?.defaultUf || lawyers[0]?.oabUf || 'SP' });
                setSyncModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sincronizar OAB</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-8 max-w-[1400px] w-full mx-auto">
          {dataLoading ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-28 bg-white border border-slate-200 animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              {activeRoute === 'overview' && (
                <OverviewView
                  cases={scopedCases}
                  movements={scopedMovements}
                  tasks={scopedTasks}
                  onOpenSync={() => setSyncModalOpen(true)}
                  onLoadExample={() => handleLoadExample()}
                  onNavigate={setActiveRoute}
                  onSelectCase={setSelectedCase}
                />
              )}

              {activeRoute === 'cases' && (
                <CasesByStateView
                  cases={scopedCases}
                  lawyers={lawyers}
                  clients={clients}
                  onSelectCase={setSelectedCase}
                  onOpenSync={() => setSyncModalOpen(true)}
                  onCreateCase={async (data) => {
                    const created = await saveCase(firmId, data);
                    setCases((prev) => [created, ...prev]);
                    showToast('Processo cadastrado.');
                  }}
                />
              )}

              {activeRoute === 'stalled' && (
                <StalledCasesView
                  cases={scopedCases}
                  callLogs={callLogs}
                  onSelectCase={setSelectedCase}
                  onToast={showToast}
                  onLogCall={async (data) => {
                    const log = await createCallLog(firmId, data);
                    setCallLogs((prev) => [log, ...prev]);
                  }}
                />
              )}

              {activeRoute === 'movements' && (
                <MovementsView
                  cases={scopedCases}
                  movements={scopedMovements}
                  focusCaseId={focusMovementCaseId}
                  onClearFocus={() => setFocusMovementCaseId(null)}
                  onToast={showToast}
                  onCreateMovement={async (data) => {
                    const m = await createMovement(firmId, data);
                    setMovements((prev) => [m, ...prev]);
                  }}
                  onUpdateDrafts={async (id, drafts) => {
                    await updateMovementDrafts(firmId, id, drafts);
                    setMovements((prev) => prev.map((m) => (m.id === id ? { ...m, ...drafts } : m)));
                  }}
                  onMarkNotified={async (id, channel) => {
                    const notifiedAt = await markMovementNotified(firmId, id, channel);
                    setMovements((prev) =>
                      prev.map((m) =>
                        m.id === id
                          ? { ...m, clientNotified: true, notifiedChannel: channel, notifiedAt }
                          : m,
                      ),
                    );
                    showToast(`Notificação marcada como enviada via ${channel}.`);
                  }}
                />
              )}

              {activeRoute === 'clients' && (
                <ClientsView
                  clients={clients}
                  lawyers={lawyers}
                  cases={cases}
                  onSaveClient={async (data, existingId) => {
                    const saved = await saveClient(firmId, data, existingId);
                    setClients((prev) =>
                      existingId ? prev.map((c) => (c.id === existingId ? saved : c)) : [saved, ...prev],
                    );
                    showToast(existingId ? 'Cliente atualizado.' : 'Cliente cadastrado.');
                  }}
                  onDeleteClient={async (id) => {
                    await removeClient(firmId, id);
                    setClients((prev) => prev.filter((c) => c.id !== id));
                    showToast('Cliente removido.');
                  }}
                />
              )}

              {activeRoute === 'lawyers' && (
                <LawyersView
                  lawyers={lawyers}
                  cases={cases}
                  onSaveLawyer={async (data, existingId) => {
                    const saved = await saveLawyer(firmId, data, existingId);
                    setLawyers((prev) =>
                      existingId ? prev.map((l) => (l.id === existingId ? saved : l)) : [saved, ...prev],
                    );
                    showToast(existingId ? 'Advogado atualizado.' : 'Advogado adicionado.');
                  }}
                  onDeleteLawyer={async (id) => {
                    await removeLawyer(firmId, id);
                    setLawyers((prev) => prev.filter((l) => l.id !== id));
                    showToast('Advogado removido.');
                  }}
                  onSyncForLawyer={(oab, uf) => {
                    setSyncPreset({ oab, uf });
                    setSyncModalOpen(true);
                  }}
                />
              )}

              {activeRoute === 'secretary' && (
                <SecretaryView
                  tasks={scopedTasks}
                  cases={scopedCases}
                  lawyers={lawyers}
                  onToast={showToast}
                  onSaveTask={async (data, existingId) => {
                    const saved = await saveTask(firmId, data, existingId);
                    setTasks((prev) =>
                      existingId ? prev.map((t) => (t.id === existingId ? saved : t)) : [saved, ...prev],
                    );
                  }}
                  onDeleteTask={async (id) => {
                    await removeTask(firmId, id);
                    setTasks((prev) => prev.filter((t) => t.id !== id));
                    showToast('Tarefa removida.');
                  }}
                />
              )}

              {activeRoute === 'tribunals' && <TribunalsView />}

              {activeRoute === 'ai-studio' && (
                <AiStudioView
                  cases={scopedCases}
                  movements={movements}
                  lawyers={lawyers}
                  pieces={pieces}
                  preselectedCase={aiPreselectedCase}
                  onToast={showToast}
                  onSavePiece={async (data, existingId) => {
                    const saved = await savePiece(firmId, data, existingId);
                    setPieces((prev) =>
                      existingId ? prev.map((p) => (p.id === existingId ? saved : p)) : [saved, ...prev],
                    );
                  }}
                  onDeletePiece={async (id) => {
                    await removePiece(firmId, id);
                    setPieces((prev) => prev.filter((p) => p.id !== id));
                    showToast('Peça excluída.');
                  }}
                />
              )}

              {activeRoute === 'analytics' && (
                <AnalyticsView
                  cases={scopedCases}
                  lawyers={lawyers}
                  movements={scopedMovements}
                  tasks={scopedTasks}
                  onToast={showToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Case Detail Drawer */}
      <CaseDetailDrawer
        key={selectedCase?.id || 'none'}
        legalCase={selectedCase}
        movements={movements}
        callLogs={callLogs}
        lawyers={lawyers}
        onClose={() => setSelectedCase(null)}
        onToast={showToast}
        onUpdate={async (id, patch) => {
          const updated = await saveCase(firmId, patch, id);
          setCases((prev) => prev.map((c) => (c.id === id ? updated : c)));
          setSelectedCase(updated);
        }}
        onDelete={async (id) => {
          await removeCase(firmId, id);
          setCases((prev) => prev.filter((c) => c.id !== id));
          showToast('Processo excluído.');
        }}
        onOpenAiStudio={(c) => {
          setAiPreselectedCase(c);
          setActiveRoute('ai-studio');
        }}
        onOpenMovementsForCase={(caseId) => {
          setFocusMovementCaseId(caseId);
          setActiveRoute('movements');
        }}
      />

      {/* OAB Sync Modal */}
      <OabSyncModal
        key={`${syncPreset.oab}-${syncPreset.uf}-${syncModalOpen}`}
        open={syncModalOpen}
        onClose={() => setSyncModalOpen(false)}
        defaultOab={syncPreset.oab}
        defaultUf={syncPreset.uf}
        lawyers={lawyers}
        onImport={handleImportDjen}
        onLoadExample={handleLoadExample}
      />

      {/* Toast feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 text-xs font-medium text-white bg-[#0F172A] border border-slate-700 shadow-lg no-print"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PautaWorkspace />
    </ErrorBoundary>
  );
}
