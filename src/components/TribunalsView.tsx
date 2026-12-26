import { useMemo, useState } from 'react';
import { ExternalLink, Mail, Phone, Search, Video } from 'lucide-react';
import { BRAZILIAN_COURTS } from '../data/brazilianCourts';
import type { JudicialSystem } from '../types/legal';

export function TribunalsView() {
  const [search, setSearch] = useState('');
  const [systemFilter, setSystemFilter] = useState<'ALL' | JudicialSystem>('ALL');

  const courts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return Object.values(BRAZILIAN_COURTS).filter((c) => {
      if (systemFilter !== 'ALL' && c.primarySystem !== systemFilter && !c.secondarySystems.includes(systemFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        c.uf.toLowerCase().includes(q) ||
        c.stateName.toLowerCase().includes(q) ||
        c.tribunal.toLowerCase().includes(q) ||
        c.primarySystem.toLowerCase().includes(q)
      );
    });
  }, [search, systemFilter]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#0F172A]">
            Diretório oficial dos tribunais (27 UFs)
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Links oficiais de peticionamento (PJe, e-SAJ, eproc e Projudi), Balcão Virtual, contatos
            centrais e identificadores da API pública do DataJud/CNJ.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="relative min-w-[210px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar estado ou tribunal..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 focus:outline-none focus:border-[#1E3A5F]"
            />
          </div>
          <select
            value={systemFilter}
            onChange={(e) => setSystemFilter(e.target.value as typeof systemFilter)}
            className="px-3 py-2 text-xs bg-white border border-slate-300"
          >
            <option value="ALL">Todos os sistemas</option>
            <option value="PJe">PJe</option>
            <option value="e-SAJ">e-SAJ</option>
            <option value="eproc">eproc</option>
            <option value="Projudi">Projudi</option>
          </select>
        </div>
      </div>

      <div className="bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-[#F8F9FB] text-slate-500 font-medium">
              <th className="py-3 px-5">UF · Tribunal</th>
              <th className="py-3 px-4">Sistema</th>
              <th className="py-3 px-4">Central · Ouvidoria</th>
              <th className="py-3 px-4">Alias DataJud</th>
              <th className="py-3 px-5 text-right">Portais oficiais</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {courts.map((c) => (
              <tr key={c.uf} className="hover:bg-slate-50 transition-colors">
                <td className="py-3 px-5">
                  <p className="font-semibold text-[#0F172A]">
                    <span className="font-mono text-[#1E3A5F] mr-1.5">{c.uf}</span>
                    {c.tribunal} — {c.stateName}
                  </p>
                  <p className="text-slate-500 mt-0.5">{c.notes}</p>
                </td>
                <td className="py-3 px-4 whitespace-nowrap text-slate-700 font-medium">
                  {c.primarySystem}
                  {c.secondarySystems.length > 0 && (
                    <span className="text-slate-400 font-normal"> / {c.secondarySystems.join(', ')}</span>
                  )}
                </td>
                <td className="py-3 px-4 whitespace-nowrap">
                  <div className="flex flex-col gap-0.5 font-mono text-slate-600">
                    <a href={`tel:${c.centralPhone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1 hover:text-[#1E3A5F]">
                      <Phone className="w-3 h-3" />
                      <span>{c.centralPhone}</span>
                    </a>
                    <a href={`mailto:${c.centralEmail}`} className="inline-flex items-center gap-1 hover:text-[#1E3A5F] font-sans text-[11px]">
                      <Mail className="w-3 h-3" />
                      <span>{c.centralEmail}</span>
                    </a>
                  </div>
                </td>
                <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-slate-500">
                  {c.datajudAlias}
                </td>
                <td className="py-3 px-5 whitespace-nowrap text-right">
                  <div className="inline-flex items-center gap-2">
                    <a
                      href={c.portalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49]"
                    >
                      <span>Sistema</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href={c.balcaoVirtualUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 font-medium text-[#1E3A5F] border border-[#1E3A5F] hover:bg-[#F0F4F8]"
                    >
                      <Video className="w-3 h-3" />
                      <span>Balcão</span>
                    </a>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
