import type { JudicialSystem } from '../types/legal';

export interface CourtDirectoryEntry {
  uf: string;
  stateName: string;
  tribunal: string;
  fullName: string;
  primarySystem: JudicialSystem;
  secondarySystems: JudicialSystem[];
  portalUrl: string;
  balcaoVirtualUrl: string;
  datajudAlias: string;
  centralPhone: string;
  centralEmail: string;
  notes: string;
}

export const BRAZILIAN_UFS = [
  'AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO',
  'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR',
  'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO',
] as const;

export const BRAZILIAN_COURTS: Record<string, CourtDirectoryEntry> = {
  AC: {
    uf: 'AC', stateName: 'Acre', tribunal: 'TJAC',
    fullName: 'Tribunal de Justiça do Estado do Acre',
    primarySystem: 'e-SAJ', secondarySystems: ['PJe'],
    portalUrl: 'https://esaj.tjac.jus.br',
    balcaoVirtualUrl: 'https://www.tjac.jus.br/balcao-virtual/',
    datajudAlias: 'api_publica_tjac',
    centralPhone: '(68) 3302-0400', centralEmail: 'ouvidoria@tjac.jus.br',
    notes: 'e-SAJ principal com integração de comunicações via DJEN/CNJ.',
  },
  AL: {
    uf: 'AL', stateName: 'Alagoas', tribunal: 'TJAL',
    fullName: 'Tribunal de Justiça do Estado de Alagoas',
    primarySystem: 'e-SAJ', secondarySystems: [],
    portalUrl: 'https://www2.tjal.jus.br/esaj',
    balcaoVirtualUrl: 'https://www.tjal.jus.br/balcao-virtual',
    datajudAlias: 'api_publica_tjal',
    centralPhone: '(82) 4009-3100', centralEmail: 'ouvidoria@tjal.jus.br',
    notes: 'Peticionamento e consulta eletrônica via portal e-SAJ.',
  },
  AM: {
    uf: 'AM', stateName: 'Amazonas', tribunal: 'TJAM',
    fullName: 'Tribunal de Justiça do Estado do Amazonas',
    primarySystem: 'e-SAJ', secondarySystems: ['Projudi'],
    portalUrl: 'https://consultasaj.tjam.jus.br',
    balcaoVirtualUrl: 'https://www.tjam.jus.br/index.php/balcao-virtual',
    datajudAlias: 'api_publica_tjam',
    centralPhone: '(92) 2129-6666', centralEmail: 'ouvidoria@tjam.jus.br',
    notes: 'e-SAJ em varas cíveis/criminais e Projudi nos Juizados.',
  },
  AP: {
    uf: 'AP', stateName: 'Amapá', tribunal: 'TJAP',
    fullName: 'Tribunal de Justiça do Estado do Amapá',
    primarySystem: 'PJe', secondarySystems: ['Outro'],
    portalUrl: 'https://pje.tjap.jus.br',
    balcaoVirtualUrl: 'https://www.tjap.jus.br/portal/balcao-virtual',
    datajudAlias: 'api_publica_tjap',
    centralPhone: '(96) 3312-3000', centralEmail: 'ouvidoria@tjap.jus.br',
    notes: 'PJe e Tucujuris conforme competência.',
  },
  BA: {
    uf: 'BA', stateName: 'Bahia', tribunal: 'TJBA',
    fullName: 'Tribunal de Justiça do Estado da Bahia',
    primarySystem: 'PJe', secondarySystems: ['Projudi'],
    portalUrl: 'https://pje.tjba.jus.br/pje/login.seam',
    balcaoVirtualUrl: 'https://www.tjba.jus.br/balcaovirtual/',
    datajudAlias: 'api_publica_tjba',
    centralPhone: '(71) 3372-5686', centralEmail: 'ouvidoria@tjba.jus.br',
    notes: 'PJe predominante em 1º e 2º graus; Projudi em juizados legados.',
  },
  CE: {
    uf: 'CE', stateName: 'Ceará', tribunal: 'TJCE',
    fullName: 'Tribunal de Justiça do Estado do Ceará',
    primarySystem: 'PJe', secondarySystems: ['e-SAJ'],
    portalUrl: 'https://pje.tjce.jus.br',
    balcaoVirtualUrl: 'https://www.tjce.jus.br/balcao-virtual/',
    datajudAlias: 'api_publica_tjce',
    centralPhone: '(85) 3108-1000', centralEmail: 'ouvidoria@tjce.jus.br',
    notes: 'Convivência entre PJe (novos feitos) e e-SAJ (acervo anterior).',
  },
  DF: {
    uf: 'DF', stateName: 'Distrito Federal', tribunal: 'TJDFT',
    fullName: 'Tribunal de Justiça do Distrito Federal e dos Territórios',
    primarySystem: 'PJe', secondarySystems: [],
    portalUrl: 'https://pje.tjdft.jus.br/pje/login.seam',
    balcaoVirtualUrl: 'https://www.tjdft.jus.br/informacoes/balcao-virtual',
    datajudAlias: 'api_publica_tjdft',
    centralPhone: '(61) 3103-7000', centralEmail: 'ouvidoria@tjdft.jus.br',
    notes: '100% digital no ecossistema PJe com Balcão Virtual integrado.',
  },
  ES: {
    uf: 'ES', stateName: 'Espírito Santo', tribunal: 'TJES',
    fullName: 'Tribunal de Justiça do Estado do Espírito Santo',
    primarySystem: 'PJe', secondarySystems: [],
    portalUrl: 'https://pje.tjes.jus.br/pje/login.seam',
    balcaoVirtualUrl: 'https://www.tjes.jus.br/balcao-virtual/',
    datajudAlias: 'api_publica_tjes',
    centralPhone: '(27) 3334-2000', centralEmail: 'ouvidoria@tjes.jus.br',
    notes: 'PJe unificado em 1ª e 2ª instâncias.',
  },
  GO: {
    uf: 'GO', stateName: 'Goiás', tribunal: 'TJGO',
    fullName: 'Tribunal de Justiça do Estado de Goiás',
    primarySystem: 'Projudi', secondarySystems: ['PJe'],
    portalUrl: 'https://projudi.tjgo.jus.br',
    balcaoVirtualUrl: 'https://www.tjgo.jus.br/index.php/balcao-virtual',
    datajudAlias: 'api_publica_tjgo',
    centralPhone: '(62) 3216-2000', centralEmail: 'ouvidoria@tjgo.jus.br',
    notes: 'Projudi/PJD consolidado na jurisdição estadual.',
  },
  MA: {
    uf: 'MA', stateName: 'Maranhão', tribunal: 'TJMA',
    fullName: 'Tribunal de Justiça do Estado do Maranhão',
    primarySystem: 'PJe', secondarySystems: [],
    portalUrl: 'https://pje.tjma.jus.br/pje/login.seam',
    balcaoVirtualUrl: 'https://www.tjma.jus.br/balcao-virtual',
    datajudAlias: 'api_publica_tjma',
    centralPhone: '(98) 2055-2000', centralEmail: 'ouvidoria@tjma.jus.br',
    notes: 'PJe unificado no 1º e 2º graus.',
  },
  MG: {
    uf: 'MG', stateName: 'Minas Gerais', tribunal: 'TJMG',
    fullName: 'Tribunal de Justiça do Estado de Minas Gerais',
    primarySystem: 'eproc', secondarySystems: ['PJe'],
    portalUrl: 'https://eproc1g.tjmg.jus.br/eproc/',
    balcaoVirtualUrl: 'https://www.tjmg.jus.br/portal-tjmg/processos/balcao-virtual/',
    datajudAlias: 'api_publica_tjmg',
    centralPhone: '(31) 3306-5100', centralEmail: 'ouvidoria@tjmg.jus.br',
    notes: 'Expansão do eproc convivendo com PJe nas varas em migração.',
  },
  MS: {
    uf: 'MS', stateName: 'Mato Grosso do Sul', tribunal: 'TJMS',
    fullName: 'Tribunal de Justiça de Mato Grosso do Sul',
    primarySystem: 'e-SAJ', secondarySystems: [],
    portalUrl: 'https://esaj.tjms.jus.br',
    balcaoVirtualUrl: 'https://www.tjms.jus.br/balcao-virtual',
    datajudAlias: 'api_publica_tjms',
    centralPhone: '(67) 3314-1300', centralEmail: 'ouvidoria@tjms.jus.br',
    notes: 'Portal e-SAJ com consulta pública e peticionamento integrado.',
  },
  MT: {
    uf: 'MT', stateName: 'Mato Grosso', tribunal: 'TJMT',
    fullName: 'Tribunal de Justiça de Mato Grosso',
    primarySystem: 'PJe', secondarySystems: [],
    portalUrl: 'https://pje.tjmt.jus.br/pje/login.seam',
    balcaoVirtualUrl: 'https://balcaovirtual.tjmt.jus.br/',
    datajudAlias: 'api_publica_tjmt',
    centralPhone: '(65) 3617-3000', centralEmail: 'ouvidoria@tjmt.jus.br',
    notes: 'PJe em todas as comarcas estaduais.',
  },
  PA: {
    uf: 'PA', stateName: 'Pará', tribunal: 'TJPA',
    fullName: 'Tribunal de Justiça do Estado do Pará',
    primarySystem: 'PJe', secondarySystems: [],
    portalUrl: 'https://pje.tjpa.jus.br/pje/login.seam',
    balcaoVirtualUrl: 'https://www.tjpa.jus.br/PortalExterno/balcao-virtual.xhtml',
    datajudAlias: 'api_publica_tjpa',
    centralPhone: '(91) 3205-3000', centralEmail: 'ouvidoria@tjpa.jus.br',
    notes: 'PJe unificado estadual.',
  },
  PB: {
    uf: 'PB', stateName: 'Paraíba', tribunal: 'TJPB',
    fullName: 'Tribunal de Justiça da Paraíba',
    primarySystem: 'PJe', secondarySystems: [],
    portalUrl: 'https://pje.tjpb.jus.br/pje/login.seam',
    balcaoVirtualUrl: 'https://www.tjpb.jus.br/balcao-virtual',
    datajudAlias: 'api_publica_tjpb',
    centralPhone: '(83) 3216-1400', centralEmail: 'ouvidoria@tjpb.jus.br',
    notes: 'PJe em 1º e 2º graus com comunicação via DJEN.',
  },
  PE: {
    uf: 'PE', stateName: 'Pernambuco', tribunal: 'TJPE',
    fullName: 'Tribunal de Justiça de Pernambuco',
    primarySystem: 'PJe', secondarySystems: [],
    portalUrl: 'https://pje.tjpe.jus.br/1g/login.seam',
    balcaoVirtualUrl: 'https://www.tjpe.jus.br/balcaovirtual',
    datajudAlias: 'api_publica_tjpe',
    centralPhone: '(81) 3182-0000', centralEmail: 'ouvidoria@tjpe.jus.br',
    notes: 'PJe com Balcão Virtual próprio para varas e gabinetes.',
  },
  PI: {
    uf: 'PI', stateName: 'Piauí', tribunal: 'TJPI',
    fullName: 'Tribunal de Justiça do Estado do Piauí',
    primarySystem: 'PJe', secondarySystems: [],
    portalUrl: 'https://pje.tjpi.jus.br/1g/login.seam',
    balcaoVirtualUrl: 'https://www.tjpi.jus.br/balcaovirtual',
    datajudAlias: 'api_publica_tjpi',
    centralPhone: '(86) 3218-0800', centralEmail: 'ouvidoria@tjpi.jus.br',
    notes: 'PJe unificado estadual.',
  },
  PR: {
    uf: 'PR', stateName: 'Paraná', tribunal: 'TJPR',
    fullName: 'Tribunal de Justiça do Estado do Paraná',
    primarySystem: 'Projudi', secondarySystems: ['PJe'],
    portalUrl: 'https://projudi.tjpr.jus.br/projudi/',
    balcaoVirtualUrl: 'https://www.tjpr.jus.br/balcao-virtual',
    datajudAlias: 'api_publica_tjpr',
    centralPhone: '(41) 3200-2000', centralEmail: 'ouvidoria@tjpr.jus.br',
    notes: 'Projudi consolidado em todo o estado, incluindo juizados e varas cíveis.',
  },
  RJ: {
    uf: 'RJ', stateName: 'Rio de Janeiro', tribunal: 'TJRJ',
    fullName: 'Tribunal de Justiça do Estado do Rio de Janeiro',
    primarySystem: 'eproc', secondarySystems: ['PJe', 'Outro'],
    portalUrl: 'https://eproc1g.tjrj.jus.br/eproc/',
    balcaoVirtualUrl: 'https://www.tjrj.jus.br/balcao-virtual',
    datajudAlias: 'api_publica_tjrj',
    centralPhone: '(21) 3133-2000', centralEmail: 'ouvidoria@tjrj.jus.br',
    notes: 'Implantação do eproc coexistindo com DCP/PJe no acervo em transição.',
  },
  RN: {
    uf: 'RN', stateName: 'Rio Grande do Norte', tribunal: 'TJRN',
    fullName: 'Tribunal de Justiça do Rio Grande do Norte',
    primarySystem: 'PJe', secondarySystems: [],
    portalUrl: 'https://pje1g.tjrn.jus.br/pje/login.seam',
    balcaoVirtualUrl: 'https://www.tjrn.jus.br/balcaovirtual',
    datajudAlias: 'api_publica_tjrn',
    centralPhone: '(84) 3673-8000', centralEmail: 'ouvidoria@tjrn.jus.br',
    notes: 'PJe 1º e 2º graus.',
  },
  RO: {
    uf: 'RO', stateName: 'Rondônia', tribunal: 'TJRO',
    fullName: 'Tribunal de Justiça de Rondônia',
    primarySystem: 'PJe', secondarySystems: [],
    portalUrl: 'https://pjepg.tjro.jus.br',
    balcaoVirtualUrl: 'https://www.tjro.jus.br/balcao-virtual',
    datajudAlias: 'api_publica_tjro',
    centralPhone: '(69) 3309-6000', centralEmail: 'ouvidoria@tjro.jus.br',
    notes: 'PJe com atendimento unificado pelo Balcão Virtual.',
  },
  RR: {
    uf: 'RR', stateName: 'Roraima', tribunal: 'TJRR',
    fullName: 'Tribunal de Justiça de Roraima',
    primarySystem: 'Projudi', secondarySystems: ['PJe'],
    portalUrl: 'https://projudi.tjrr.jus.br',
    balcaoVirtualUrl: 'https://www.tjrr.jus.br/balcao-virtual',
    datajudAlias: 'api_publica_tjrr',
    centralPhone: '(95) 3198-4000', centralEmail: 'ouvidoria@tjrr.jus.br',
    notes: 'Projudi e PJe conforme unidade judicial.',
  },
  RS: {
    uf: 'RS', stateName: 'Rio Grande do Sul', tribunal: 'TJRS',
    fullName: 'Tribunal de Justiça do Rio Grande do Sul',
    primarySystem: 'eproc', secondarySystems: [],
    portalUrl: 'https://eproc1g.tjrs.jus.br/eproc/',
    balcaoVirtualUrl: 'https://www.tjrs.jus.br/novo/balcao-virtual/',
    datajudAlias: 'api_publica_tjrs',
    centralPhone: '(51) 3210-6000', centralEmail: 'ouvidoria@tjrs.jus.br',
    notes: 'Referência nacional em eproc estadual.',
  },
  SC: {
    uf: 'SC', stateName: 'Santa Catarina', tribunal: 'TJSC',
    fullName: 'Tribunal de Justiça de Santa Catarina',
    primarySystem: 'eproc', secondarySystems: ['e-SAJ'],
    portalUrl: 'https://eproc1g.tjsc.jus.br/eproc/',
    balcaoVirtualUrl: 'https://www.tjsc.jus.br/web/balcao-virtual',
    datajudAlias: 'api_publica_tjsc',
    centralPhone: '(48) 3287-1000', centralEmail: 'ouvidoria@tjsc.jus.br',
    notes: 'eproc adotado amplamente com acervo histórico no e-SAJ.',
  },
  SE: {
    uf: 'SE', stateName: 'Sergipe', tribunal: 'TJSE',
    fullName: 'Tribunal de Justiça de Sergipe',
    primarySystem: 'Outro', secondarySystems: ['PJe'],
    portalUrl: 'https://www.tjse.jus.br/portal/',
    balcaoVirtualUrl: 'https://www.tjse.jus.br/balcaovirtual/',
    datajudAlias: 'api_publica_tjse',
    centralPhone: '(79) 3226-3100', centralEmail: 'ouvidoria@tjse.jus.br',
    notes: 'Portal próprio SCPv/Advogado integrado ao DJEN.',
  },
  SP: {
    uf: 'SP', stateName: 'São Paulo', tribunal: 'TJSP',
    fullName: 'Tribunal de Justiça do Estado de São Paulo',
    primarySystem: 'e-SAJ', secondarySystems: ['eproc'],
    portalUrl: 'https://esaj.tjsp.jus.br/esaj/',
    balcaoVirtualUrl: 'https://www.tjsp.jus.br/BalcaoVirtual',
    datajudAlias: 'api_publica_tjsp',
    centralPhone: '(11) 4802-9394', centralEmail: 'ouvidoria@tjsp.jus.br',
    notes: 'e-SAJ consolidado em transição progressiva para o eproc.',
  },
  TO: {
    uf: 'TO', stateName: 'Tocantins', tribunal: 'TJTO',
    fullName: 'Tribunal de Justiça do Estado do Tocantins',
    primarySystem: 'eproc', secondarySystems: [],
    portalUrl: 'https://eproc1.tjto.jus.br/eprocV2_prod_1grau/',
    balcaoVirtualUrl: 'https://www.tjto.jus.br/balcao-virtual',
    datajudAlias: 'api_publica_tjto',
    centralPhone: '(63) 3218-4200', centralEmail: 'ouvidoria@tjto.jus.br',
    notes: '100% digital no eproc.',
  },
};

export function inferUfFromTribunal(sigla: string): string {
  const s = sigla.toUpperCase();
  const match = Object.values(BRAZILIAN_COURTS).find((c) => c.tribunal === s);
  if (match) return match.uf;
  const tjMatch = s.match(/^TJ([A-Z]{2})/);
  if (tjMatch && BRAZILIAN_COURTS[tjMatch[1]]) return tjMatch[1];
  return 'SP';
}

export function getCourtByUf(uf: string): CourtDirectoryEntry {
  return BRAZILIAN_COURTS[uf.toUpperCase()] || BRAZILIAN_COURTS.SP;
}

export function getSystemLoginUrl(tribunal: string, uf: string): string {
  const entry = Object.values(BRAZILIAN_COURTS).find((c) => c.tribunal === tribunal.toUpperCase()) || getCourtByUf(uf);
  return entry.portalUrl;
}
