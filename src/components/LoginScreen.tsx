import { useState } from 'react';
import { ArrowRight, Scale } from 'lucide-react';

interface LoginScreenProps {
  onSignIn: () => Promise<void>;
  error?: string | null;
}

const HERO_IMAGE_PATH = '/src/assets/images/legal_library_architecture_1798255865226.jpg';

export function LoginScreen({ onSignIn, error }: LoginScreenProps) {
  const [loading, setLoading] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    try {
      await onSignIn();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FB] grid grid-cols-1 lg:grid-cols-12 items-stretch">
      <div className="lg:col-span-6 flex flex-col justify-between px-8 py-10 sm:px-14 lg:px-20 bg-white border-r border-slate-200">
        <div className="flex items-center justify-between">
          <span className="font-display text-2xl font-semibold tracking-tight text-[#0F172A]">
            Pauta
          </span>
          <span className="text-xs text-slate-500 font-medium">
            PJe · e-SAJ · eproc · Projudi
          </span>
        </div>

        <div className="max-w-lg my-14 lg:my-0">
          <p className="text-xs font-medium text-[#9A6B2F] tracking-wide mb-4">
            Controladoria e secretaria jurídica integrada
          </p>
          <h1
            className="font-display text-4xl sm:text-5xl font-semibold text-[#0F172A] leading-[1.1] tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            Todos os processos da sua OAB em um único lugar.
          </h1>
          <p className="mt-6 text-[15px] text-slate-600 leading-relaxed">
            Sincronize publicações diretamente do Diário de Justiça Eletrônico Nacional (CNJ),
            organize sua carteira por estado com telefone e e-mail dos gabinetes, acompanhe processos
            parados há mais de 50 dias e envie atualizações prontas aos clientes via WhatsApp e e-mail.
          </p>

          <div className="mt-8 pt-8 border-t border-slate-200 grid grid-cols-2 gap-x-8 gap-y-5 text-sm">
            <div>
              <p className="font-semibold text-[#0F172A]">Consulta por OAB</p>
              <p className="mt-1 text-slate-500 text-xs leading-relaxed">
                Integração real com DJEN / Comunica PJe e diretório dos 27 estados.
              </p>
            </div>
            <div>
              <p className="font-semibold text-[#0F172A]">Alerta +50 dias</p>
              <p className="mt-1 text-slate-500 text-xs leading-relaxed">
                Fila dedicada com contato da vara, registro de ligações e e-mail de celeridade.
              </p>
            </div>
            <div>
              <p className="font-semibold text-[#0F172A]">Clientes atualizados</p>
              <p className="mt-1 text-slate-500 text-xs leading-relaxed">
                Resumos automáticos em linguagem clara com envio direto no WhatsApp.
              </p>
            </div>
            <div>
              <p className="font-semibold text-[#0F172A]">Peças e previsibilidade</p>
              <p className="mt-1 text-slate-500 text-xs leading-relaxed">
                Inteligência artificial apoiada no histórico real do seu escritório.
              </p>
            </div>
          </div>

          <div className="mt-10">
            <button
              type="button"
              onClick={handleClick}
              disabled={loading}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-6 py-3.5 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{loading ? 'Abrindo autenticação...' : 'Entrar com Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            {error && (
              <p className="mt-3 text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2">
                {error}
              </p>
            )}
          </div>
        </div>

        <p className="text-xs text-slate-400">
          Seus dados ficam isolados na conta do seu escritório com criptografia em nuvem.
        </p>
      </div>

      <div className="hidden lg:block lg:col-span-6 relative overflow-hidden bg-[#1E3A5F]">
        {!imgFailed ? (
          <img
            src={HERO_IMAGE_PATH}
            alt="Biblioteca contemporânea de escritório de advocacia brasileiro"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#1E3A5F] to-[#0F172A]">
            <Scale className="w-20 h-20 text-white/25" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/85 via-[#0F172A]/20 to-transparent" />
        <div className="absolute bottom-12 left-12 right-12 text-white">
          <p className="font-display text-2xl font-medium leading-snug max-w-md">
            Da abertura da inicial ao levantamento do alvará, cada prazo sob controle.
          </p>
          <p className="mt-3 text-sm text-white/75">
            27 Tribunais de Justiça estaduais · Fontes oficiais do CNJ
          </p>
        </div>
      </div>
    </div>
  );
}
