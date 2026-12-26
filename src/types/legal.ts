export type JudicialSystem = 'PJe' | 'e-SAJ' | 'eproc' | 'Projudi' | 'Outro';

export type CaseStatus =
  | 'Abertura'
  | 'Em Andamento'
  | 'Prazo Aberto'
  | 'Concluso'
  | 'Aguardando Decisão'
  | 'Recurso'
  | 'Finalizado';

export type CaseOutcome =
  | 'Em Aberto'
  | 'Procedente'
  | 'Parcialmente Procedente'
  | 'Acordo'
  | 'Improcedente'
  | 'Extinto';

export type TaskCategory =
  | 'Protocolo'
  | 'Prazo'
  | 'Audiência'
  | 'Ligação Gabinete'
  | 'Cliente'
  | 'Diligência'
  | 'Encerramento';

export type TaskStage = 'Abertura' | 'Acompanhamento' | 'Comunicação' | 'Finalização';

export type TaskPriority = 'Alta' | 'Média' | 'Normal';

export interface FirmProfile {
  ownerId: string;
  name: string;
  defaultOab: string;
  defaultUf: string;
  seeded: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Lawyer {
  id: string;
  ownerId: string;
  name: string;
  oabNumber: string;
  oabUf: string;
  extraUfs: string[];
  specialty: string;
  email: string;
  phone: string;
}

export interface Client {
  id: string;
  ownerId: string;
  name: string;
  document: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  lawyerId: string;
  notes: string;
}

export interface LegalCase {
  id: string;
  ownerId: string;
  cnjNumber: string;
  uf: string;
  tribunal: string;
  system: JudicialSystem;
  courtUnit: string;
  judgeName: string;
  courtPhone: string;
  courtEmail: string;
  balcaoUrl: string;
  portalUrl: string;
  caseClass: string;
  subject: string;
  claimValue: number;
  instance: string;
  status: CaseStatus;
  outcome: CaseOutcome;
  lawyerId: string;
  lawyerName: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  opposingParty: string;
  lastMovementDate: string;
  lastMovementTitle: string;
  unnotifiedCount: number;
  notes: string;
}

export interface Movement {
  id: string;
  ownerId: string;
  caseId: string;
  cnjNumber: string;
  uf: string;
  tribunal: string;
  date: string;
  type: string;
  title: string;
  rawText: string;
  aiSummary: string;
  whatsappDraft: string;
  emailSubject: string;
  emailDraft: string;
  clientNotified: boolean;
  notifiedChannel: 'Nenhum' | 'WhatsApp' | 'E-mail' | 'Ambos';
  notifiedAt: string;
  source: 'DJEN' | 'DataJud' | 'Manual';
}

export interface LegalTask {
  id: string;
  ownerId: string;
  caseId: string;
  cnjNumber: string;
  title: string;
  category: TaskCategory;
  stage: TaskStage;
  priority: TaskPriority;
  dueDate: string;
  assigneeLawyerId: string;
  courtActionUrl: string;
  completed: boolean;
  notes: string;
}

export interface CallLog {
  id: string;
  ownerId: string;
  caseId: string;
  cnjNumber: string;
  contactName: string;
  channel: 'Telefone' | 'Balcão Virtual' | 'E-mail' | 'Presencial';
  outcome: string;
  nextFollowUp: string;
  notes: string;
  createdAt?: unknown;
}

export interface LegalPiece {
  id: string;
  ownerId: string;
  caseId: string;
  cnjNumber: string;
  pieceType: string;
  title: string;
  content: string;
  instructions: string;
  status: 'Rascunho' | 'Revisada' | 'Protocolada';
}

export interface DjenItem {
  id: string;
  numeroProcesso: string;
  numeroProcessoMascara: string;
  siglaTribunal: string;
  nomeOrgao: string;
  tipoComunicacao: string;
  nomeClasse: string;
  dataDisponibilizacao: string;
  texto: string;
  link: string;
  destinatarios: { nome: string; polo: string }[];
  advogados: { nome: string; oab: string }[];
}

export type ActiveRoute =
  | 'overview'
  | 'cases'
  | 'stalled'
  | 'movements'
  | 'clients'
  | 'lawyers'
  | 'secretary'
  | 'ai-studio'
  | 'analytics'
  | 'tribunals';
