import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { clipStr, dateDaysAgo, dateDaysAhead } from './formatters';
import { getCourtByUf } from '../data/brazilianCourts';
import type {
  CallLog,
  Client,
  DjenItem,
  FirmProfile,
  Lawyer,
  LegalCase,
  LegalPiece,
  LegalTask,
  Movement,
} from '../types/legal';

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export async function ensureFirmProfile(firmId: string, displayName: string): Promise<FirmProfile> {
  const path = `firms/${firmId}`;
  try {
    const ref = doc(db, 'firms', firmId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as FirmProfile;
    }
    const initial = {
      ownerId: firmId,
      name: clipStr(displayName || 'Escritório Jurídico', 160),
      defaultOab: '',
      defaultUf: 'SP',
      seeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, initial);
    return {
      ownerId: firmId,
      name: initial.name,
      defaultOab: '',
      defaultUf: 'SP',
      seeded: false,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateFirmProfile(
  firmId: string,
  current: FirmProfile,
  patch: Partial<Pick<FirmProfile, 'name' | 'defaultOab' | 'defaultUf' | 'seeded'>>,
): Promise<void> {
  const path = `firms/${firmId}`;
  try {
    await updateDoc(doc(db, 'firms', firmId), {
      name: clipStr(patch.name ?? current.name, 160),
      defaultOab: clipStr(patch.defaultOab ?? current.defaultOab, 32),
      defaultUf: clipStr((patch.defaultUf ?? current.defaultUf).toUpperCase(), 2),
      seeded: patch.seeded ?? current.seeded,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchFirmWorkspaceData(firmId: string) {
  const readCol = async <T extends { id: string }>(sub: string, max = 100): Promise<T[]> => {
    const path = `firms/${firmId}/${sub}`;
    try {
      const q = query(
        collection(db, 'firms', firmId, sub),
        where('ownerId', '==', firmId),
        limit(max),
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) } as T));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  };

  const [lawyers, clients, cases, movements, tasks, callLogs, pieces] = await Promise.all([
    readCol<Lawyer>('lawyers', 50),
    readCol<Client>('clients', 100),
    readCol<LegalCase>('cases', 120),
    readCol<Movement>('movements', 120),
    readCol<LegalTask>('tasks', 120),
    readCol<CallLog>('callLogs', 100),
    readCol<LegalPiece>('pieces', 60),
  ]);

  return { lawyers, clients, cases, movements, tasks, callLogs, pieces };
}

// ---------- Lawyers ----------
export async function saveLawyer(firmId: string, data: Omit<Lawyer, 'id' | 'ownerId'>, existingId?: string): Promise<Lawyer> {
  const id = existingId || makeId('adv');
  const path = `firms/${firmId}/lawyers/${id}`;
  const cleanExtra = (data.extraUfs || [])
    .map((u) => u.trim().toUpperCase().slice(0, 2))
    .filter((u) => u.length === 2)
    .slice(0, 27);
  const payload = {
    ownerId: firmId,
    name: clipStr(data.name, 140),
    oabNumber: clipStr(data.oabNumber.replace(/\D/g, '') || data.oabNumber, 32),
    oabUf: clipStr(data.oabUf.toUpperCase(), 2),
    extraUfs: cleanExtra,
    specialty: clipStr(data.specialty, 120),
    email: clipStr(data.email, 160),
    phone: clipStr(data.phone, 40),
    updatedAt: serverTimestamp(),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'firms', firmId, 'lawyers', id), payload);
    } else {
      await setDoc(doc(db, 'firms', firmId, 'lawyers', id), { ...payload, createdAt: serverTimestamp() });
    }
    return {
      id,
      ownerId: firmId,
      name: payload.name,
      oabNumber: payload.oabNumber,
      oabUf: payload.oabUf,
      extraUfs: payload.extraUfs,
      specialty: payload.specialty,
      email: payload.email,
      phone: payload.phone,
    };
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeLawyer(firmId: string, lawyerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'firms', firmId, 'lawyers', lawyerId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `firms/${firmId}/lawyers/${lawyerId}`);
  }
}

// ---------- Clients ----------
export async function saveClient(firmId: string, data: Omit<Client, 'id' | 'ownerId'>, existingId?: string): Promise<Client> {
  const id = existingId || makeId('cli');
  const path = `firms/${firmId}/clients/${id}`;
  const payload = {
    ownerId: firmId,
    name: clipStr(data.name, 160),
    document: clipStr(data.document, 32),
    email: clipStr(data.email, 160),
    phone: clipStr(data.phone, 40),
    city: clipStr(data.city, 100),
    state: clipStr(data.state.toUpperCase(), 2),
    lawyerId: clipStr(data.lawyerId, 128),
    notes: clipStr(data.notes, 2000),
    updatedAt: serverTimestamp(),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'firms', firmId, 'clients', id), payload);
    } else {
      await setDoc(doc(db, 'firms', firmId, 'clients', id), { ...payload, createdAt: serverTimestamp() });
    }
    return { id, ...payload };
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeClient(firmId: string, clientId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'firms', firmId, 'clients', clientId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `firms/${firmId}/clients/${clientId}`);
  }
}

// ---------- Cases ----------
export async function saveCase(firmId: string, data: Omit<LegalCase, 'id' | 'ownerId'>, existingId?: string): Promise<LegalCase> {
  const id = existingId || makeId('proc');
  const path = `firms/${firmId}/cases/${id}`;
  const payload = {
    ownerId: firmId,
    cnjNumber: clipStr(data.cnjNumber, 32),
    uf: clipStr(data.uf.toUpperCase(), 2),
    tribunal: clipStr(data.tribunal.toUpperCase(), 40),
    system: data.system,
    courtUnit: clipStr(data.courtUnit, 200),
    judgeName: clipStr(data.judgeName, 160),
    courtPhone: clipStr(data.courtPhone, 60),
    courtEmail: clipStr(data.courtEmail, 160),
    balcaoUrl: clipStr(data.balcaoUrl, 500),
    portalUrl: clipStr(data.portalUrl, 500),
    caseClass: clipStr(data.caseClass, 160),
    subject: clipStr(data.subject, 200),
    claimValue: Math.max(0, Number(data.claimValue) || 0),
    instance: clipStr(data.instance, 40),
    status: data.status,
    outcome: data.outcome,
    lawyerId: clipStr(data.lawyerId, 128),
    lawyerName: clipStr(data.lawyerName, 140),
    clientId: clipStr(data.clientId, 128),
    clientName: clipStr(data.clientName, 160),
    clientPhone: clipStr(data.clientPhone, 40),
    clientEmail: clipStr(data.clientEmail, 160),
    opposingParty: clipStr(data.opposingParty, 180),
    lastMovementDate: clipStr(data.lastMovementDate, 32),
    lastMovementTitle: clipStr(data.lastMovementTitle, 300),
    unnotifiedCount: Math.max(0, Math.floor(Number(data.unnotifiedCount) || 0)),
    notes: clipStr(data.notes, 4000),
    updatedAt: serverTimestamp(),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'firms', firmId, 'cases', id), payload);
    } else {
      await setDoc(doc(db, 'firms', firmId, 'cases', id), { ...payload, createdAt: serverTimestamp() });
    }
    return { id, ...payload };
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeCase(firmId: string, caseId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'firms', firmId, 'cases', caseId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `firms/${firmId}/cases/${caseId}`);
  }
}

// ---------- Movements ----------
export async function createMovement(firmId: string, data: Omit<Movement, 'id' | 'ownerId'>): Promise<Movement> {
  const id = makeId('mov');
  const path = `firms/${firmId}/movements/${id}`;
  const payload = {
    ownerId: firmId,
    caseId: clipStr(data.caseId, 128),
    cnjNumber: clipStr(data.cnjNumber, 32),
    uf: clipStr(data.uf.toUpperCase(), 2),
    tribunal: clipStr(data.tribunal.toUpperCase(), 40),
    date: clipStr(data.date, 32),
    type: clipStr(data.type, 120),
    title: clipStr(data.title, 260),
    rawText: clipStr(data.rawText, 8000),
    aiSummary: clipStr(data.aiSummary, 3000),
    whatsappDraft: clipStr(data.whatsappDraft, 3000),
    emailSubject: clipStr(data.emailSubject, 240),
    emailDraft: clipStr(data.emailDraft, 4000),
    clientNotified: Boolean(data.clientNotified),
    notifiedChannel: data.notifiedChannel,
    notifiedAt: clipStr(data.notifiedAt, 40),
    source: data.source,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'firms', firmId, 'movements', id), payload);
    return {
      id,
      ownerId: firmId,
      caseId: payload.caseId,
      cnjNumber: payload.cnjNumber,
      uf: payload.uf,
      tribunal: payload.tribunal,
      date: payload.date,
      type: payload.type,
      title: payload.title,
      rawText: payload.rawText,
      aiSummary: payload.aiSummary,
      whatsappDraft: payload.whatsappDraft,
      emailSubject: payload.emailSubject,
      emailDraft: payload.emailDraft,
      clientNotified: payload.clientNotified,
      notifiedChannel: payload.notifiedChannel,
      notifiedAt: payload.notifiedAt,
      source: payload.source,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateMovementDrafts(
  firmId: string,
  movementId: string,
  drafts: Pick<Movement, 'aiSummary' | 'whatsappDraft' | 'emailSubject' | 'emailDraft'>,
): Promise<void> {
  const path = `firms/${firmId}/movements/${movementId}`;
  try {
    await updateDoc(doc(db, 'firms', firmId, 'movements', movementId), {
      aiSummary: clipStr(drafts.aiSummary, 3000),
      whatsappDraft: clipStr(drafts.whatsappDraft, 3000),
      emailSubject: clipStr(drafts.emailSubject, 240),
      emailDraft: clipStr(drafts.emailDraft, 4000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markMovementNotified(
  firmId: string,
  movementId: string,
  channel: 'WhatsApp' | 'E-mail' | 'Ambos',
): Promise<string> {
  const notifiedAt = new Date().toISOString();
  const path = `firms/${firmId}/movements/${movementId}`;
  try {
    await updateDoc(doc(db, 'firms', firmId, 'movements', movementId), {
      clientNotified: true,
      notifiedChannel: channel,
      notifiedAt,
      updatedAt: serverTimestamp(),
    });
    return notifiedAt;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------- Tasks ----------
export async function saveTask(firmId: string, data: Omit<LegalTask, 'id' | 'ownerId'>, existingId?: string): Promise<LegalTask> {
  const id = existingId || makeId('tsk');
  const path = `firms/${firmId}/tasks/${id}`;
  const payload = {
    ownerId: firmId,
    caseId: clipStr(data.caseId, 128),
    cnjNumber: clipStr(data.cnjNumber, 32),
    title: clipStr(data.title, 240),
    category: data.category,
    stage: data.stage,
    priority: data.priority,
    dueDate: clipStr(data.dueDate, 32),
    assigneeLawyerId: clipStr(data.assigneeLawyerId, 128),
    courtActionUrl: clipStr(data.courtActionUrl, 500),
    completed: Boolean(data.completed),
    notes: clipStr(data.notes, 2000),
    updatedAt: serverTimestamp(),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'firms', firmId, 'tasks', id), payload);
    } else {
      await setDoc(doc(db, 'firms', firmId, 'tasks', id), { ...payload, createdAt: serverTimestamp() });
    }
    return { id, ...payload };
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeTask(firmId: string, taskId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'firms', firmId, 'tasks', taskId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `firms/${firmId}/tasks/${taskId}`);
  }
}

// ---------- Call Logs ----------
export async function createCallLog(firmId: string, data: Omit<CallLog, 'id' | 'ownerId' | 'createdAt'>): Promise<CallLog> {
  const id = makeId('call');
  const path = `firms/${firmId}/callLogs/${id}`;
  const payload = {
    ownerId: firmId,
    caseId: clipStr(data.caseId, 128),
    cnjNumber: clipStr(data.cnjNumber, 32),
    contactName: clipStr(data.contactName, 160),
    channel: data.channel,
    outcome: clipStr(data.outcome, 300),
    nextFollowUp: clipStr(data.nextFollowUp, 32),
    notes: clipStr(data.notes, 2000),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'firms', firmId, 'callLogs', id), payload);
    return {
      id,
      ownerId: firmId,
      caseId: payload.caseId,
      cnjNumber: payload.cnjNumber,
      contactName: payload.contactName,
      channel: payload.channel,
      outcome: payload.outcome,
      nextFollowUp: payload.nextFollowUp,
      notes: payload.notes,
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// ---------- Legal Pieces ----------
export async function savePiece(firmId: string, data: Omit<LegalPiece, 'id' | 'ownerId'>, existingId?: string): Promise<LegalPiece> {
  const id = existingId || makeId('peca');
  const path = `firms/${firmId}/pieces/${id}`;
  const payload = {
    ownerId: firmId,
    caseId: clipStr(data.caseId, 128),
    cnjNumber: clipStr(data.cnjNumber, 32),
    pieceType: clipStr(data.pieceType, 120),
    title: clipStr(data.title, 240),
    content: clipStr(data.content, 25000),
    instructions: clipStr(data.instructions, 2000),
    status: data.status,
    updatedAt: serverTimestamp(),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'firms', firmId, 'pieces', id), payload);
    } else {
      await setDoc(doc(db, 'firms', firmId, 'pieces', id), { ...payload, createdAt: serverTimestamp() });
    }
    return { id, ...payload };
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removePiece(firmId: string, pieceId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'firms', firmId, 'pieces', pieceId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `firms/${firmId}/pieces/${pieceId}`);
  }
}

// ---------- Import real DJEN items into Cases + Movements ----------
export async function importDjenItems(
  firmId: string,
  items: DjenItem[],
  lawyer: Lawyer | null,
  existingCases: LegalCase[],
  ufFallback: string,
): Promise<{ createdCases: LegalCase[]; createdMovements: Movement[] }> {
  const createdCases: LegalCase[] = [];
  const createdMovements: Movement[] = [];
  const byCnj = new Map(existingCases.map((c) => [c.cnjNumber.replace(/\D/g, ''), c]));

  for (const item of items.slice(0, 20)) {
    const cleanCnj = item.numeroProcesso.replace(/\D/g, '');
    const displayCnj = item.numeroProcessoMascara || item.numeroProcesso;
    if (!displayCnj) continue;

    const uf = item.siglaTribunal.match(/^TJ([A-Z]{2})/)?.[1] || ufFallback.toUpperCase();
    const court = getCourtByUf(uf);

    let targetCase = byCnj.get(cleanCnj);
    if (!targetCase) {
      const clientParty = item.destinatarios[0]?.nome || 'Cliente (via DJEN)';
      const opposing = item.destinatarios[1]?.nome || 'A confirmar nos autos';
      targetCase = await saveCase(firmId, {
        cnjNumber: displayCnj,
        uf: court.uf,
        tribunal: item.siglaTribunal || court.tribunal,
        system: court.primarySystem,
        courtUnit: item.nomeOrgao || court.fullName,
        judgeName: '',
        courtPhone: court.centralPhone,
        courtEmail: court.centralEmail,
        balcaoUrl: court.balcaoVirtualUrl,
        portalUrl: item.link || court.portalUrl,
        caseClass: item.nomeClasse || 'Classe a confirmar',
        subject: item.tipoComunicacao || 'Comunicação DJEN',
        claimValue: 0,
        instance: '1º Grau',
        status: 'Prazo Aberto',
        outcome: 'Em Aberto',
        lawyerId: lawyer?.id || '',
        lawyerName: lawyer?.name || item.advogados[0]?.nome || '',
        clientId: '',
        clientName: clientParty,
        clientPhone: '',
        clientEmail: '',
        opposingParty: opposing,
        lastMovementDate: item.dataDisponibilizacao || new Date().toISOString().slice(0, 10),
        lastMovementTitle: item.tipoComunicacao || 'Publicação recebida via DJEN',
        unnotifiedCount: 1,
        notes: `Importado oficialmente do DJEN / Comunica PJe em ${new Date().toLocaleDateString('pt-BR')}.`,
      });
      byCnj.set(cleanCnj, targetCase);
      createdCases.push(targetCase);
    }

    const mov = await createMovement(firmId, {
      caseId: targetCase.id,
      cnjNumber: targetCase.cnjNumber,
      uf: targetCase.uf,
      tribunal: targetCase.tribunal,
      date: item.dataDisponibilizacao || new Date().toISOString().slice(0, 10),
      type: item.tipoComunicacao || 'Publicação DJEN',
      title: `${item.tipoComunicacao || 'Intimação'} — ${item.nomeOrgao || targetCase.tribunal}`,
      rawText: item.texto || 'Publicação sem texto integral retornado.',
      aiSummary: '',
      whatsappDraft: '',
      emailSubject: '',
      emailDraft: '',
      clientNotified: false,
      notifiedChannel: 'Nenhum',
      notifiedAt: '',
      source: 'DJEN',
    });
    createdMovements.push(mov);
  }

  return { createdCases, createdMovements };
}

// ---------- Explicit Sample Portfolio Seeding (User-Triggered Only) ----------
export async function seedExampleFirmPortfolio(firmId: string, oabNumber: string, oabUf: string): Promise<void> {
  const batch = writeBatch(db);
  const ts = serverTimestamp();
  const baseLawyerId = 'adv_seed_1';
  const lawyer2Id = 'adv_seed_2';
  const lawyer3Id = 'adv_seed_3';

  const lawyers = [
    {
      id: baseLawyerId,
      ownerId: firmId,
      name: 'Dr. Henrique Almeida',
      oabNumber: clipStr(oabNumber || '318492', 32),
      oabUf: clipStr(oabUf || 'SP', 2),
      extraUfs: ['RJ', 'MG', 'DF'],
      specialty: 'Contencioso Cível e Empresarial',
      email: 'henrique@almeidabanca.adv.br',
      phone: '(11) 99124-3310',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: lawyer2Id,
      ownerId: firmId,
      name: 'Dra. Camila Nogueira',
      oabNumber: '204811',
      oabUf: 'RJ',
      extraUfs: ['ES', 'BA'],
      specialty: 'Direito do Consumidor e Bancário',
      email: 'camila@almeidabanca.adv.br',
      phone: '(21) 98845-2040',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: lawyer3Id,
      ownerId: firmId,
      name: 'Dr. Rafael Monteiro',
      oabNumber: '149308',
      oabUf: 'MG',
      extraUfs: ['PR', 'RS', 'SC'],
      specialty: 'Direito Trabalhista e Imobiliário',
      email: 'rafael@almeidabanca.adv.br',
      phone: '(31) 99412-7760',
      createdAt: ts,
      updatedAt: ts,
    },
  ];
  lawyers.forEach((l) => batch.set(doc(db, 'firms', firmId, 'lawyers', l.id), l));

  const clients = [
    {
      id: 'cli_seed_1', ownerId: firmId, name: 'Construtora Horizonte Ltda.', document: '18.492.301/0001-44',
      email: 'juridico@horizonteconstrutora.com.br', phone: '(11) 99811-2240', city: 'São Paulo', state: 'SP',
      lawyerId: baseLawyerId, notes: 'Carteira estratégica de contratos imobiliários.', createdAt: ts, updatedAt: ts,
    },
    {
      id: 'cli_seed_2', ownerId: firmId, name: 'Mariana Costa Ribeiro', document: '342.198.405-22',
      email: 'mariana.ribeiro@exemplo.com.br', phone: '(21) 99740-1122', city: 'Rio de Janeiro', state: 'RJ',
      lawyerId: lawyer2Id, notes: 'Prefere atualização detalhada via WhatsApp.', createdAt: ts, updatedAt: ts,
    },
    {
      id: 'cli_seed_3', ownerId: firmId, name: 'Grupo Logístico Serra Azul S.A.', document: '09.844.112/0001-90',
      email: 'contencioso@serraazul.com.br', phone: '(31) 98422-9015', city: 'Belo Horizonte', state: 'MG',
      lawyerId: lawyer3Id, notes: 'Relatório mensal consolidado às sextas-feiras.', createdAt: ts, updatedAt: ts,
    },
    {
      id: 'cli_seed_4', ownerId: firmId, name: 'Roberto Alves Ferreira', document: '119.503.828-71',
      email: 'roberto.ferreira@exemplo.com.br', phone: '(41) 99105-4432', city: 'Curitiba', state: 'PR',
      lawyerId: lawyer3Id, notes: 'Ação revisional e indenizatória.', createdAt: ts, updatedAt: ts,
    },
    {
      id: 'cli_seed_5', ownerId: firmId, name: 'Clínica Vida Plena S/S', document: '27.611.983/0001-12',
      email: 'diretoria@clinicavidaplena.com.br', phone: '(71) 99201-8844', city: 'Salvador', state: 'BA',
      lawyerId: lawyer2Id, notes: 'Demanda contra operadora de saúde.', createdAt: ts, updatedAt: ts,
    },
  ];
  clients.forEach((c) => batch.set(doc(db, 'firms', firmId, 'clients', c.id), c));

  const cases = [
    {
      id: 'proc_seed_1', ownerId: firmId, cnjNumber: '1048291-55.2025.8.26.0100', uf: 'SP', tribunal: 'TJSP',
      system: 'e-SAJ', courtUnit: '14ª Vara Cível — Foro Central João Mendes Jr.', judgeName: 'Dr. Eduardo Vasconcelos',
      courtPhone: '(11) 3489-6140', courtEmail: 'upj11a15civel@tjsp.jus.br',
      balcaoUrl: 'https://www.tjsp.jus.br/BalcaoVirtual', portalUrl: 'https://esaj.tjsp.jus.br/esaj/',
      caseClass: 'Procedimento Comum Cível', subject: 'Rescisão Contratual e Indenização', claimValue: 385000,
      instance: '1º Grau', status: 'Concluso', outcome: 'Em Aberto',
      lawyerId: baseLawyerId, lawyerName: 'Dr. Henrique Almeida',
      clientId: 'cli_seed_1', clientName: 'Construtora Horizonte Ltda.', clientPhone: '(11) 99811-2240',
      clientEmail: 'juridico@horizonteconstrutora.com.br', opposingParty: 'Fornecedora Alfa Materiais Ltda.',
      lastMovementDate: dateDaysAgo(78), lastMovementTitle: 'Conclusos para Decisão Interlocutória',
      unnotifiedCount: 1, notes: 'Pedido de tutela de urgência pendente há mais de 75 dias. Cobrar gabinete.',
      createdAt: ts, updatedAt: ts,
    },
    {
      id: 'proc_seed_2', ownerId: firmId, cnjNumber: '0819234-12.2025.8.19.0001', uf: 'RJ', tribunal: 'TJRJ',
      system: 'eproc', courtUnit: '6ª Vara Cível da Comarca da Capital', judgeName: 'Dra. Beatriz Sampaio',
      courtPhone: '(21) 3133-2840', courtEmail: 'cap06vciv@tjrj.jus.br',
      balcaoUrl: 'https://www.tjrj.jus.br/balcao-virtual', portalUrl: 'https://eproc1g.tjrj.jus.br/eproc/',
      caseClass: 'Ação de Obrigação de Fazer c/c Danos Morais', subject: 'Negativação Indevida / Bancário', claimValue: 62000,
      instance: '1º Grau', status: 'Prazo Aberto', outcome: 'Em Aberto',
      lawyerId: lawyer2Id, lawyerName: 'Dra. Camila Nogueira',
      clientId: 'cli_seed_2', clientName: 'Mariana Costa Ribeiro', clientPhone: '(21) 99740-1122',
      clientEmail: 'mariana.ribeiro@exemplo.com.br', opposingParty: 'Banco Sul Atlântico S.A.',
      lastMovementDate: dateDaysAgo(4), lastMovementTitle: 'Intimação para réplica à contestação (15 dias úteis)',
      unnotifiedCount: 1, notes: 'Juntar comprovantes de pagamento e protocolo no Procon.',
      createdAt: ts, updatedAt: ts,
    },
    {
      id: 'proc_seed_3', ownerId: firmId, cnjNumber: '5190442-88.2024.8.13.0024', uf: 'MG', tribunal: 'TJMG',
      system: 'eproc', courtUnit: '3ª Vara Empresarial de Belo Horizonte', judgeName: 'Dr. Marcelo Diniz',
      courtPhone: '(31) 3232-9103', courtEmail: 'bhe3empresarial@tjmg.jus.br',
      balcaoUrl: 'https://www.tjmg.jus.br/portal-tjmg/processos/balcao-virtual/', portalUrl: 'https://eproc1g.tjmg.jus.br/eproc/',
      caseClass: 'Execução de Título Extrajudicial', subject: 'Inadimplemento de Frete Corporativo', claimValue: 540000,
      instance: '1º Grau', status: 'Concluso', outcome: 'Em Aberto',
      lawyerId: lawyer3Id, lawyerName: 'Dr. Rafael Monteiro',
      clientId: 'cli_seed_3', clientName: 'Grupo Logístico Serra Azul S.A.', clientPhone: '(31) 98422-9015',
      clientEmail: 'contencioso@serraazul.com.br', opposingParty: 'Distribuidora Nacional Express Ltda.',
      lastMovementDate: dateDaysAgo(162), lastMovementTitle: 'Conclusos para Despacho — Pedido de Sisbajud',
      unnotifiedCount: 0, notes: 'Crítico: mais de 160 dias sem apreciação do bloqueio Sisbajud.',
      createdAt: ts, updatedAt: ts,
    },
    {
      id: 'proc_seed_4', ownerId: firmId, cnjNumber: '8014722-30.2025.8.05.0001', uf: 'BA', tribunal: 'TJBA',
      system: 'PJe', courtUnit: '9ª Vara de Relações de Consumo — Salvador', judgeName: 'Dra. Renata Oliveira',
      courtPhone: '(71) 3483-5909', courtEmail: '9vrelconsumo@tjba.jus.br',
      balcaoUrl: 'https://www.tjba.jus.br/balcaovirtual/', portalUrl: 'https://pje.tjba.jus.br/pje/login.seam',
      caseClass: 'Ação de Cobrança Contratual', subject: 'Glosa Indevida de Procedimentos Médicos', claimValue: 198000,
      instance: '1º Grau', status: 'Aguardando Decisão', outcome: 'Em Aberto',
      lawyerId: lawyer2Id, lawyerName: 'Dra. Camila Nogueira',
      clientId: 'cli_seed_5', clientName: 'Clínica Vida Plena S/S', clientPhone: '(71) 99201-8844',
      clientEmail: 'diretoria@clinicavidaplena.com.br', opposingParty: 'Plano Saúde Total Operadora Ltda.',
      lastMovementDate: dateDaysAgo(104), lastMovementTitle: 'Autos conclusos para sentença de mérito',
      unnotifiedCount: 0, notes: 'Aguardar contato no Balcão Virtual com assessor do gabinete.',
      createdAt: ts, updatedAt: ts,
    },
    {
      id: 'proc_seed_5', ownerId: firmId, cnjNumber: '0023419-74.2024.8.16.0001', uf: 'PR', tribunal: 'TJPR',
      system: 'Projudi', courtUnit: '2ª Vara Cível de Curitiba', judgeName: 'Dr. Gustavo Azevedo',
      courtPhone: '(41) 3200-4102', courtEmail: 'ctba-2vciv@tjpr.jus.br',
      balcaoUrl: 'https://www.tjpr.jus.br/balcao-virtual', portalUrl: 'https://projudi.tjpr.jus.br/projudi/',
      caseClass: 'Ação Indenizatória', subject: 'Vício Construtivo e Reparação', claimValue: 145000,
      instance: '1º Grau', status: 'Finalizado', outcome: 'Procedente',
      lawyerId: lawyer3Id, lawyerName: 'Dr. Rafael Monteiro',
      clientId: 'cli_seed_4', clientName: 'Roberto Alves Ferreira', clientPhone: '(41) 99105-4432',
      clientEmail: 'roberto.ferreira@exemplo.com.br', opposingParty: 'Residencial Parque Verde SPE',
      lastMovementDate: dateDaysAgo(18), lastMovementTitle: 'Sentença transitada em julgado e alvará levantado',
      unnotifiedCount: 0, notes: 'Êxito integral com honorários sucumbenciais de 15%.',
      createdAt: ts, updatedAt: ts,
    },
    {
      id: 'proc_seed_6', ownerId: firmId, cnjNumber: '0711902-41.2024.8.07.0001', uf: 'DF', tribunal: 'TJDFT',
      system: 'PJe', courtUnit: '1ª Turma Cível — Brasília', judgeName: 'Des. Carlos Eduardo Prado',
      courtPhone: '(61) 3103-6401', courtEmail: 'gab1turmacivel@tjdft.jus.br',
      balcaoUrl: 'https://www.tjdft.jus.br/informacoes/balcao-virtual', portalUrl: 'https://pje.tjdft.jus.br/pje/login.seam',
      caseClass: 'Apelação Cível', subject: 'Equilíbrio Econômico-Financeiro de Contrato', claimValue: 490000,
      instance: '2º Grau', status: 'Recurso', outcome: 'Acordo',
      lawyerId: baseLawyerId, lawyerName: 'Dr. Henrique Almeida',
      clientId: 'cli_seed_1', clientName: 'Construtora Horizonte Ltda.', clientPhone: '(11) 99811-2240',
      clientEmail: 'juridico@horizonteconstrutora.com.br', opposingParty: 'Engenharia Brasília S.A.',
      lastMovementDate: dateDaysAgo(12), lastMovementTitle: 'Homologação de acordo em audiência do CEJUSC',
      unnotifiedCount: 0, notes: 'Acordo fechado em 82% do valor pleiteado com pagamento em 3 parcelas.',
      createdAt: ts, updatedAt: ts,
    },
  ];
  cases.forEach((c) => batch.set(doc(db, 'firms', firmId, 'cases', c.id), c));

  const movements = [
    {
      id: 'mov_seed_1', ownerId: firmId, caseId: 'proc_seed_2', cnjNumber: '0819234-12.2025.8.19.0001',
      uf: 'RJ', tribunal: 'TJRJ', date: dateDaysAgo(4), type: 'Intimação',
      title: 'Abertura de prazo para réplica à contestação',
      rawText: 'Fica a parte autora intimada, por seu advogado, para se manifestar sobre a contestação e documentos juntados pelo réu no prazo legal de 15 (quinze) dias úteis, nos termos do art. 351 do CPC.',
      aiSummary: '', whatsappDraft: '', emailSubject: '', emailDraft: '',
      clientNotified: false, notifiedChannel: 'Nenhum', notifiedAt: '', source: 'DJEN',
      createdAt: ts, updatedAt: ts,
    },
    {
      id: 'mov_seed_2', ownerId: firmId, caseId: 'proc_seed_1', cnjNumber: '1048291-55.2025.8.26.0100',
      uf: 'SP', tribunal: 'TJSP', date: dateDaysAgo(78), type: 'Conclusão',
      title: 'Conclusos para Decisão Interlocutória',
      rawText: 'Certifico e dou fé que os presentes autos foram remetidos conclusos ao MM. Juiz de Direito para apreciação do pedido de tutela de urgência.',
      aiSummary: 'O processo foi encaminhado à mesa do juiz para analisar o pedido urgente. Não houve nova movimentação desde então, motivo pelo qual recomenda-se contato direto com o gabinete.',
      whatsappDraft: 'Olá! Atualizando o seu processo em São Paulo: ele está com o juiz aguardando a decisão sobre o pedido urgente. Como já passou de 50 dias sem retorno, nossa equipe vai acionar o gabinete para pedir prioridade na análise.',
      emailSubject: 'Atualização do Processo 1048291-55.2025.8.26.0100',
      emailDraft: 'Prezada equipe da Construtora Horizonte,\n\nInformamos que o processo segue concluso ao magistrado para apreciação da tutela de urgência. Por ultrapassar 50 dias sem andamento, já agendamos cobrança formal ao gabinete.\n\nAtenciosamente,\nDr. Henrique Almeida',
      clientNotified: false, notifiedChannel: 'Nenhum', notifiedAt: '', source: 'DataJud',
      createdAt: ts, updatedAt: ts,
    },
  ];
  movements.forEach((m) => batch.set(doc(db, 'firms', firmId, 'movements', m.id), m));

  const tasks = [
    {
      id: 'tsk_seed_1', ownerId: firmId, caseId: 'proc_seed_2', cnjNumber: '0819234-12.2025.8.19.0001',
      title: 'Elaborar e protocolar réplica no eproc TJRJ', category: 'Prazo', stage: 'Acompanhamento',
      priority: 'Alta', dueDate: dateDaysAhead(9), assigneeLawyerId: lawyer2Id,
      courtActionUrl: 'https://eproc1g.tjrj.jus.br/eproc/', completed: false,
      notes: 'Revisar jurisprudência sobre dano moral in re ipsa.', createdAt: ts, updatedAt: ts,
    },
    {
      id: 'tsk_seed_2', ownerId: firmId, caseId: 'proc_seed_3', cnjNumber: '5190442-88.2024.8.13.0024',
      title: 'Ligar para 3ª Vara Empresarial BH (parado +160 dias)', category: 'Ligação Gabinete', stage: 'Acompanhamento',
      priority: 'Alta', dueDate: dateDaysAhead(1), assigneeLawyerId: lawyer3Id,
      courtActionUrl: 'https://www.tjmg.jus.br/portal-tjmg/processos/balcao-virtual/', completed: false,
      notes: 'Cobrar despacho do pedido de bloqueio via Sisbajud.', createdAt: ts, updatedAt: ts,
    },
    {
      id: 'tsk_seed_3', ownerId: firmId, caseId: 'proc_seed_1', cnjNumber: '1048291-55.2025.8.26.0100',
      title: 'Enviar memorial de celeridade por e-mail ao gabinete TJSP', category: 'Ligação Gabinete', stage: 'Comunicação',
      priority: 'Média', dueDate: dateDaysAhead(2), assigneeLawyerId: baseLawyerId,
      courtActionUrl: 'https://www.tjsp.jus.br/BalcaoVirtual', completed: false,
      notes: 'Anexar protocolo e demonstrar urgência contratual.', createdAt: ts, updatedAt: ts,
    },
    {
      id: 'tsk_seed_4', ownerId: firmId, caseId: 'proc_seed_5', cnjNumber: '0023419-74.2024.8.16.0001',
      title: 'Emitir recibo final e encerrar dossiê do cliente', category: 'Encerramento', stage: 'Finalização',
      priority: 'Normal', dueDate: dateDaysAhead(4), assigneeLawyerId: lawyer3Id,
      courtActionUrl: 'https://projudi.tjpr.jus.br/projudi/', completed: false,
      notes: 'Confirmar recebimento do alvará na conta do cliente.', createdAt: ts, updatedAt: ts,
    },
  ];
  tasks.forEach((t) => batch.set(doc(db, 'firms', firmId, 'tasks', t.id), t));

  const callLog = {
    id: 'call_seed_1', ownerId: firmId, caseId: 'proc_seed_3', cnjNumber: '5190442-88.2024.8.13.0024',
    contactName: 'Assessora Patrícia (Secretaria 3ª Vara)', channel: 'Telefone',
    outcome: 'Informou que o processo entrou na fila de triagem da semana.',
    nextFollowUp: dateDaysAhead(7), notes: 'Retornar ligação se não houver despacho em 5 dias úteis.',
    createdAt: ts,
  };
  batch.set(doc(db, 'firms', firmId, 'callLogs', callLog.id), callLog);

  batch.update(doc(db, 'firms', firmId), { seeded: true, defaultOab: clipStr(oabNumber || '318492', 32), defaultUf: clipStr(oabUf || 'SP', 2), updatedAt: ts });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `firms/${firmId}/seed`);
  }
}
