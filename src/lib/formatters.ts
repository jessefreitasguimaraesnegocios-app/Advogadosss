export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatDateBR(dateStr: string): string {
  if (!dateStr) return '—';
  const clean = dateStr.slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function daysSince(dateStr: string): number {
  if (!dateStr) return 0;
  const clean = dateStr.slice(0, 10);
  const parsed = new Date(`${clean}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return 0;
  const now = new Date();
  const diff = now.getTime() - parsed.getTime();
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
}

export function sanitizePhoneBR(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('55') && digits.length >= 12) return digits;
  return `55${digits}`;
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const num = sanitizePhoneBR(phone);
  const encoded = encodeURIComponent(text);
  return num ? `https://wa.me/${num}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function buildMailtoUrl(email: string, subject: string, body: string): string {
  const params = new URLSearchParams();
  if (subject) params.set('subject', subject);
  if (body) params.set('body', body);
  return `mailto:${encodeURIComponent(email.trim())}?${params.toString().replace(/\+/g, '%20')}`;
}

export function formatCnjNumber(raw: string): string {
  const d = raw.replace(/\D/g, '');
  if (d.length !== 20) return raw.trim();
  return `${d.slice(0, 7)}-${d.slice(7, 9)}.${d.slice(9, 13)}.${d.slice(13, 14)}.${d.slice(14, 16)}.${d.slice(16, 20)}`;
}

export function getStallTier(days: number): { label: string; colorClass: string; urgent: boolean } {
  if (days >= 150) {
    return { label: 'Crítico', colorClass: 'text-[#991B1B] bg-[#FEF2F2] border-[#FECACA]', urgent: true };
  }
  if (days >= 90) {
    return { label: 'Prioridade alta', colorClass: 'text-[#9A3412] bg-[#FFF7ED] border-[#FED7AA]', urgent: true };
  }
  if (days >= 50) {
    return { label: 'Atenção', colorClass: 'text-[#92400E] bg-[#FFFBEB] border-[#FDE68A]', urgent: true };
  }
  return { label: 'Regular', colorClass: 'text-[#166534] bg-[#F0FDF4] border-[#BBF7D0]', urgent: false };
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(';') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(';'), ...rows.map((r) => r.map(escape).join(';'))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function dateDaysAgo(days: number): string {
  const dt = new Date(Date.now() - days * 86400000);
  return dt.toISOString().slice(0, 10);
}

export function dateDaysAhead(days: number): string {
  const dt = new Date(Date.now() + days * 86400000);
  return dt.toISOString().slice(0, 10);
}

export function clipStr(value: string | undefined | null, maxLen: number): string {
  return String(value ?? '').trim().slice(0, maxLen);
}
