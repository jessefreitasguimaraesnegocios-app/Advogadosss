import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const MODEL_TEXT = 'gemini-helium';

const app = express();
app.use(express.json({ limit: '2mb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, geminiConfigured: Boolean(process.env.GEMINI_API_KEY), datajudConfigured: Boolean(process.env.DATAJUD_API_KEY) });
});

// ---------------------------------------------------------------------------
// 1. Official CNJ DJEN / Comunica PJe Public API (Real Lookup by OAB + UF)
// ---------------------------------------------------------------------------
const oabQuerySchema = z.object({
  numeroOab: z.string().trim().min(1).max(20).transform((v) => v.replace(/\D/g, '')),
  ufOab: z.string().trim().length(2).transform((v) => v.toUpperCase()),
  dataInicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dataFim: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  itensPorPagina: z.coerce.number().int().min(1).max(100).optional(),
});

app.get('/api/oab/sync', async (req: Request, res: Response) => {
  const parsed = oabQuerySchema.safeParse(req.query);
  if (!parsed.success || !parsed.data.numeroOab) {
    res.status(400).json({ error: 'Informe um número de OAB válido e a UF da seccional (ex.: SP, RJ, MG).' });
    return;
  }

  const { numeroOab, ufOab, itensPorPagina = 50 } = parsed.data;
  const today = new Date();
  const defaultEnd = today.toISOString().slice(0, 10);
  const startDt = new Date(today.getTime() - 45 * 24 * 60 * 60 * 1000);
  const defaultStart = startDt.toISOString().slice(0, 10);

  const inicio = parsed.data.dataInicio || defaultStart;
  const fim = parsed.data.dataFim || defaultEnd;

  const url = new URL('https://comunicaapi.pje.jus.br/api/v1/comunicacao');
  url.searchParams.set('numeroOab', numeroOab);
  url.searchParams.set('ufOab', ufOab);
  url.searchParams.set('dataDisponibilizacaoInicio', inicio);
  url.searchParams.set('dataDisponibilizacaoFim', fim);
  url.searchParams.set('itensPorPagina', String(itensPorPagina));
  url.searchParams.set('pagina', '1');

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const upstream = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'PautaJuridica/1.0',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!upstream.ok) {
      const text = await upstream.text().catch(() => '');
      res.status(upstream.status).json({
        error: `A API oficial do DJEN/CNJ respondeu com status ${upstream.status}.`,
        details: text.slice(0, 300),
      });
      return;
    }

    const payload = await upstream.json() as { count?: number; items?: Array<Record<string, unknown>> };
    const rawItems = Array.isArray(payload?.items) ? payload.items : [];

    const items = rawItems.map((it) => {
      const recipients = Array.isArray(it.destinatarios)
        ? (it.destinatarios as Array<{ nome?: string; polo?: string }>)
            .map((d) => ({ nome: String(d.nome || ''), polo: String(d.polo || '') }))
        : [];
      const lawyers = Array.isArray(it.destinatarioadvogados)
        ? (it.destinatarioadvogados as Array<{ advogado?: { nome?: string; numero_oab?: string; uf_oab?: string } }>)
            .map((a) => ({
              nome: String(a.advogado?.nome || ''),
              oab: `${a.advogado?.numero_oab || ''}/${a.advogado?.uf_oab || ''}`,
            }))
        : [];
      return {
        id: String(it.id || `${it.numero_processo}-${it.data_disponibilizacao}`),
        numeroProcesso: String(it.numero_processo || it.numeroprocessocommascara || ''),
        numeroProcessoMascara: String(it.numeroprocessocommascara || it.numero_processo || ''),
        siglaTribunal: String(it.siglaTribunal || ''),
        nomeOrgao: String(it.nomeOrgao || ''),
        tipoComunicacao: String(it.tipoComunicacao || 'Comunicação'),
        nomeClasse: String(it.nomeClasse || ''),
        dataDisponibilizacao: String(it.data_disponibilizacao || it.datadisponibilizacao || '').slice(0, 10),
        texto: String(it.texto || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 7500),
        link: String(it.link || ''),
        destinatarios: recipients,
        advogados: lawyers,
      };
    });

    res.json({
      source: 'DJEN / Comunica PJe (CNJ)',
      query: { numeroOab, ufOab, dataInicio: inicio, dataFim: fim },
      totalFound: typeof payload?.count === 'number' ? payload.count : items.length,
      items,
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    res.status(502).json({
      error: isAbort
        ? 'Tempo limite excedido ao consultar a API oficial do DJEN/CNJ. Tente um período menor.'
        : 'Não foi possível conectar ao servidor do DJEN/CNJ no momento. Tente novamente em instantes.',
    });
  }
});

// ---------------------------------------------------------------------------
// 2. Official CNJ DataJud Public API Proxy (Lookup by CNJ 20-digit Number)
// ---------------------------------------------------------------------------
let cachedPublicDatajudKey: { key: string; fetchedAt: number } | null = null;

async function resolveDatajudApiKey(): Promise<string | null> {
  const envKey = process.env.DATAJUD_API_KEY?.trim();
  if (envKey) return envKey;

  const sixHours = 6 * 60 * 60 * 1000;
  if (cachedPublicDatajudKey && Date.now() - cachedPublicDatajudKey.fetchedAt < sixHours) {
    return cachedPublicDatajudKey.key;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch('https://datajud-wiki.cnj.jus.br/api-publica/acesso', {
      headers: { 'User-Agent': 'PautaJuridica/1.0' },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const html = await resp.text();
    const plain = html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
    const match = plain.match(/APIKey\s+([A-Za-z0-9+/=]{24,120})/);
    if (match?.[1]) {
      cachedPublicDatajudKey = { key: match[1], fetchedAt: Date.now() };
      return match[1];
    }
    return null;
  } catch {
    return null;
  }
}

const datajudSchema = z.object({
  cnjNumber: z.string().trim().min(10).max(32),
  alias: z.string().regex(/^api_publica_[a-z0-9]+$/),
});

app.post('/api/datajud/search', async (req: Request, res: Response) => {
  const parsed = datajudSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Número CNJ ou código do tribunal inválido.' });
    return;
  }

  const apiKey = await resolveDatajudApiKey();
  if (!apiKey) {
    res.status(503).json({
      error: 'Não foi possível obter a chave pública do DataJud automaticamente. Configure DATAJUD_API_KEY nas variáveis de ambiente (Secrets).',
      needsConfig: true,
      docsUrl: 'https://datajud-wiki.cnj.jus.br/api-publica/acesso',
    });
    return;
  }

  const cleanNumber = parsed.data.cnjNumber.replace(/\D/g, '');
  const endpoint = `https://api-publica.datajud.cnj.jus.br/${parsed.data.alias}/_search`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `APIKey ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: {
          match: {
            numeroProcesso: cleanNumber,
          },
        },
        size: 1,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!upstream.ok) {
      if (upstream.status === 401 || upstream.status === 403) {
        cachedPublicDatajudKey = null;
      }
      res.status(upstream.status).json({
        error: `A API do DataJud respondeu com status ${upstream.status}. Verifique a chave pública vigente no wiki do CNJ.`,
      });
      return;
    }

    const data = await upstream.json() as { hits?: { hits?: Array<{ _source?: Record<string, unknown> }> } };
    const hit = data?.hits?.hits?.[0]?._source;
    if (!hit) {
      res.status(404).json({ error: 'Processo não encontrado na base pública do DataJud para este tribunal.' });
      return;
    }

    res.json({ source: 'DataJud / CNJ', process: hit });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    res.status(502).json({
      error: isAbort
        ? 'Tempo limite excedido ao consultar o DataJud.'
        : 'Falha de comunicação com o servidor do DataJud/CNJ.',
    });
  }
});

// ---------------------------------------------------------------------------
// 3. Gemini AI — Summarize Movement + Client WhatsApp & E-mail Drafts
// ---------------------------------------------------------------------------
const summarizeSchema = z.object({
  cnjNumber: z.string().min(1).max(40),
  tribunal: z.string().max(60).optional(),
  clientName: z.string().max(160).optional(),
  lawyerName: z.string().max(140).optional(),
  movementType: z.string().max(120).optional(),
  movementDate: z.string().max(32).optional(),
  rawText: z.string().min(5).max(8000),
});

app.post('/api/ai/summarize-movement', async (req: Request, res: Response) => {
  const parsed = summarizeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Informe o texto da movimentação para gerar o resumo.' });
    return;
  }
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({ error: 'Serviço de IA não configurado (GEMINI_API_KEY ausente).' });
    return;
  }

  const d = parsed.data;
  const prompt = `Analise a movimentação processual abaixo e produza:
1. Um resumo objetivo e claro em português acessível (sem juridiquês excessivo).
2. A próxima ação prática recomendada para o escritório/secretaria.
3. Uma mensagem acolhedora, clara e profissional pronta para WhatsApp ao cliente (use parágrafos curtos, sem excesso de emojis, no máximo 1-2 se fizer sentido ou nenhum).
4. Um assunto e um corpo de e-mail formal e cordial para o cliente.
5. Estimativa de prazo em dias úteis caso o texto mencione prazo (ou 0 se não mencionado), deixando claro para o advogado conferir o prazo legal oficial.

Dados:
- Processo: ${d.cnjNumber}
- Tribunal: ${d.tribunal || 'Não informado'}
- Cliente: ${d.clientName || 'Cliente'}
- Advogado(a): ${d.lawyerName || 'Equipe Jurídica'}
- Tipo: ${d.movementType || 'Movimentação'}
- Data: ${d.movementDate || 'Recente'}

Texto oficial da movimentação:
"""
${d.rawText}
"""`;

  try {
    const interaction = await ai.interactions.create({
      model: MODEL_TEXT,
      system_instruction:
        'Você é um assistente jurídico sênior de um escritório brasileiro. Responda exclusivamente em português do Brasil, de forma fiel ao texto fornecido, sem inventar fatos, valores ou prazos não presentes na publicação.',
      input: prompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            aiSummary: { type: 'string', description: 'Resumo claro da movimentação em 2 a 4 frases.' },
            recommendedAction: { type: 'string', description: 'Próximo passo prático para o escritório.' },
            whatsappDraft: { type: 'string', description: 'Mensagem pronta para enviar no WhatsApp ao cliente.' },
            emailSubject: { type: 'string', description: 'Assunto claro e profissional do e-mail.' },
            emailDraft: { type: 'string', description: 'Corpo completo do e-mail pronto para envio ao cliente.' },
            suggestedDeadlineDays: { type: 'integer', description: 'Dias úteis identificados no texto ou 0.' },
          },
          required: ['aiSummary', 'recommendedAction', 'whatsappDraft', 'emailSubject', 'emailDraft', 'suggestedDeadlineDays'],
        },
      },
    });

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      res.status(502).json({ error: 'Resposta vazia do serviço de IA.' });
      return;
    }

    const result = JSON.parse(jsonText);
    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro desconhecido';
    res.status(500).json({ error: `Falha ao gerar resumo com IA: ${msg.slice(0, 220)}` });
  }
});

// ---------------------------------------------------------------------------
// 4. Gemini AI — Draft Legal Piece Grounded on Case Facts + Firm History
// ---------------------------------------------------------------------------
const draftPieceSchema = z.object({
  pieceType: z.string().min(2).max(120),
  cnjNumber: z.string().max(40).optional(),
  uf: z.string().max(2).optional(),
  tribunal: z.string().max(60).optional(),
  courtUnit: z.string().max(200).optional(),
  judgeName: z.string().max(160).optional(),
  caseClass: z.string().max(160).optional(),
  subject: z.string().max(200).optional(),
  claimValue: z.number().nonnegative().optional(),
  clientName: z.string().max(160).optional(),
  opposingParty: z.string().max(180).optional(),
  lawyerName: z.string().max(140).optional(),
  lawyerOab: z.string().max(40).optional(),
  recentMovements: z.array(z.string().max(1000)).max(10).optional(),
  historicalStats: z.string().max(1500).optional(),
  instructions: z.string().max(3000).optional(),
});

app.post('/api/ai/draft-piece', async (req: Request, res: Response) => {
  const parsed = draftPieceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dados insuficientes para elaborar a peça jurídica.' });
    return;
  }
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({ error: 'Serviço de IA não configurado (GEMINI_API_KEY ausente).' });
    return;
  }

  const d = parsed.data;
  const prompt = `Elabore uma minuta completa e tecnicamente rigorosa de: ${d.pieceType}.

DADOS DO PROCESSO:
- Número CNJ: ${d.cnjNumber || '[A distribuir]'}
- Tribunal / UF: ${d.tribunal || ''} (${d.uf || ''})
- Juízo / Vara / Câmara: ${d.courtUnit || '[Inserir Vara/Comarca]'}
- Magistrado / Relator: ${d.judgeName || '[Não especificado]'}
- Classe: ${d.caseClass || '[Não especificada]'}
- Assunto: ${d.subject || '[Não especificado]'}
- Valor da Causa: ${d.claimValue ? `R$ ${d.claimValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '[Inserir valor]'}
- Parte Cliente / Representada: ${d.clientName || '[NOME DO CLIENTE]'}
- Parte Contrária: ${d.opposingParty || '[PARTE CONTRÁRIA]'}
- Advogado(a) Subscritor(a): ${d.lawyerName || '[NOME DO ADVOGADO]'} — OAB ${d.lawyerOab || '[Nº/UF]'}

ÚLTIMAS MOVIMENTAÇÕES:
${(d.recentMovements || []).length > 0 ? d.recentMovements!.map((m, i) => `${i + 1}. ${m}`).join('\n') : 'Nenhuma movimentação informada.'}

HISTÓRICO DO ESCRITÓRIO (referência estatística para alinhar estratégia):
${d.historicalStats || 'Sem histórico adicional informado.'}

INSTRUÇÕES ESPECÍFICAS DO ADVOGADO:
${d.instructions || 'Adotar fundamentação sólida conforme CPC/2015, CF/88 e legislação aplicável.'}

Estruture a peça com:
- Endereçamento correto ao juízo/tribunal
- Número dos autos (quando houver)
- Qualificação (com campos entre colchetes para dados pessoais faltantes, nunca inventando CPF/endereço)
- I. Dos Fatos / Síntese Processual
- II. Do Direito e Fundamentos Jurídicos (cite dispositivos reais do CPC/CF/CC/CDC/CLT conforme o tema, sem inventar números de jurisprudência específicos)
- III. Dos Pedidos
- Valor da causa (quando aplicável)
- Fecho, local, data e assinatura.`;

  try {
    const interaction = await ai.interactions.create({
      model: MODEL_TEXT,
      system_instruction:
        'Você é um advogado redator sênior brasileiro. Redija peças processuais claras, persuasivas e prontas para revisão do advogado. Não invente números de acórdãos, CPFs, endereços ou datas — utilize marcadores [PREENCHER] para informações ausentes.',
      input: prompt,
      store: false,
    });

    const content = interaction.output_text?.trim();
    if (!content) {
      res.status(502).json({ error: 'A IA retornou uma minuta vazia.' });
      return;
    }

    res.json({ title: `${d.pieceType} — ${d.cnjNumber || d.clientName || 'Novo Caso'}`, content });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro desconhecido';
    res.status(500).json({ error: `Falha ao gerar peça jurídica: ${msg.slice(0, 220)}` });
  }
});

// ---------------------------------------------------------------------------
// 5. Gemini AI — Predict Case Outcome Based on Firm Historical Data
// ---------------------------------------------------------------------------
const predictSchema = z.object({
  cnjNumber: z.string().max(40),
  uf: z.string().max(2),
  tribunal: z.string().max(60),
  system: z.string().max(40),
  caseClass: z.string().max(160),
  subject: z.string().max(200),
  claimValue: z.number().nonnegative(),
  daysStalled: z.number().int().nonnegative(),
  status: z.string().max(60),
  movementsSummary: z.string().max(3000),
  historicalSummary: z.string().max(2000),
});

app.post('/api/ai/predict-case', async (req: Request, res: Response) => {
  const parsed = predictSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dados inválidos para análise de previsibilidade.' });
    return;
  }
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({ error: 'Serviço de IA não configurado (GEMINI_API_KEY ausente).' });
    return;
  }

  const d = parsed.data;
  const prompt = `Realize uma análise gerencial de previsibilidade para este processo judicial brasileiro, considerando o estágio atual e o histórico consolidado do escritório. Deixe transparente que trata-se de estimativa analítica para apoio à decisão (não garantia de resultado).

Processo: ${d.cnjNumber} | ${d.tribunal} (${d.uf}) — Sistema ${d.system}
Classe: ${d.caseClass} | Assunto: ${d.subject}
Valor da causa: R$ ${d.claimValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
Status atual: ${d.status} | Dias sem movimentação: ${d.daysStalled}
Resumo de movimentações: ${d.movementsSummary || 'Sem histórico registrado'}
Base histórica do escritório: ${d.historicalSummary}`;

  try {
    const interaction = await ai.interactions.create({
      model: MODEL_TEXT,
      system_instruction:
        'Você é um especialista em jurimetria e controladoria jurídica brasileira. Seja cauteloso, objetivo e realista nas estimativas.',
      input: prompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            successProbability: { type: 'integer', description: 'Probabilidade estimada de êxito ou acordo favorável (5 a 95).' },
            estimatedDaysToDecision: { type: 'integer', description: 'Estimativa de dias corridos até a próxima decisão relevante ou sentença.' },
            riskLevel: { type: 'string', enum: ['Baixo', 'Moderado', 'Alto'] },
            keyStrengths: { type: 'array', items: { type: 'string' } },
            keyRisks: { type: 'array', items: { type: 'string' } },
            recommendedNextStep: { type: 'string' },
            historicalBasis: { type: 'string', description: 'Explicação clara de como os dados históricos fundamentam a estimativa.' },
          },
          required: ['successProbability', 'estimatedDaysToDecision', 'riskLevel', 'keyStrengths', 'keyRisks', 'recommendedNextStep', 'historicalBasis'],
        },
      },
    });

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      res.status(502).json({ error: 'Resposta vazia da análise de previsibilidade.' });
      return;
    }

    res.json(JSON.parse(jsonText));
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro desconhecido';
    res.status(500).json({ error: `Falha na análise de previsibilidade: ${msg.slice(0, 220)}` });
  }
});

// ---------------------------------------------------------------------------
// 6. Gemini AI — Generate Formal Court Cabinet Follow-up E-mail (+50 days)
// ---------------------------------------------------------------------------
const stallEmailSchema = z.object({
  cnjNumber: z.string().max(40),
  tribunal: z.string().max(60),
  courtUnit: z.string().max(200),
  judgeName: z.string().max(160).optional(),
  clientName: z.string().max(160),
  lawyerName: z.string().max(140),
  lawyerOab: z.string().max(40),
  daysStalled: z.number().int().nonnegative(),
  lastMovementTitle: z.string().max(300),
});

app.post('/api/ai/stall-email', async (req: Request, res: Response) => {
  const parsed = stallEmailSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dados incompletos para gerar a cobrança ao gabinete.' });
    return;
  }
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({ error: 'Serviço de IA não configurado (GEMINI_API_KEY ausente).' });
    return;
  }

  const d = parsed.data;
  try {
    const interaction = await ai.interactions.create({
      model: MODEL_TEXT,
      system_instruction:
        'Redija comunicações institucionais respeitosas, urbanas e objetivas endereçadas a Secretarias/Gabinetes de Varas e Câmaras do Poder Judiciário brasileiro.',
      input: `Escreva um e-mail institucional solicitando atenção/impulsionamento para processo parado há ${d.daysStalled} dias.
- Processo: ${d.cnjNumber}
- Tribunal / Vara: ${d.tribunal} — ${d.courtUnit}
- Magistrado(a)/Relator(a): ${d.judgeName || 'Excelentíssimo(a) Senhor(a) Juiz(a) / Relator(a)'}
- Parte representada: ${d.clientName}
- Advogado(a): ${d.lawyerName} (OAB ${d.lawyerOab})
- Última movimentação: ${d.lastMovementTitle}
Cite brevemente o princípio da razoável duração do processo (art. 5º, LXXVIII, CF/88) e o art. 139, II, do CPC de forma respeitosa e cooperativa.`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            subject: { type: 'string' },
            body: { type: 'string' },
            callScript: { type: 'string', description: 'Roteiro curto de 3 a 4 frases para o advogado falar ao telefone com o gabinete/cartório.' },
          },
          required: ['subject', 'body', 'callScript'],
        },
      },
    });

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      res.status(502).json({ error: 'Resposta vazia da IA.' });
      return;
    }
    res.json(JSON.parse(jsonText));
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro desconhecido';
    res.status(500).json({ error: `Falha ao gerar e-mail de cobrança: ${msg.slice(0, 220)}` });
  }
});

// ---------------------------------------------------------------------------
// Mount Vite middleware in development or static dist in production
// ---------------------------------------------------------------------------
async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Pauta server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
