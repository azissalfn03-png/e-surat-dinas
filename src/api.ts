import {
  AgencySettings,
  AuditEntry,
  RoleDefinition,
  SuratRecord,
  UserAccount,
} from './types/surat';

const BASE = '';

async function req<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.error ?? `Permintaan gagal (${res.status}).`);
  }
  return data as T;
}

export const api = {
  config: () => req<{ agency: AgencySettings; roles: RoleDefinition[]; users: UserAccount[] }>('/api/config'),

  surat: () => req<SuratRecord[]>('/api/surat'),
  createSurat: (s: SuratRecord) =>
    req<SuratRecord>('/api/surat', { method: 'POST', body: JSON.stringify(s) }),
  updateSurat: (id: string, patch: Record<string, unknown>) =>
    req<SuratRecord>(`/api/surat/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteSurat: (id: string) => req<{ ok: true }>(`/api/surat/${id}`, { method: 'DELETE' }),

  audit: () => req<AuditEntry[]>('/api/audit'),
  appendAudit: (e: AuditEntry) =>
    req<AuditEntry>('/api/audit', { method: 'POST', body: JSON.stringify(e) }),

  login: (nip: string, pin: string) =>
    req<UserAccount>('/api/login', { method: 'POST', body: JSON.stringify({ nip, pin }) }),

  setRole: (id: string, permissions: Record<string, boolean>) =>
    req<RoleDefinition>(`/api/roles/${id}`, { method: 'PATCH', body: JSON.stringify({ permissions }) }),
  setAgency: (a: AgencySettings) =>
    req<AgencySettings>('/api/agency', { method: 'PATCH', body: JSON.stringify(a) }),

  reset: () => req<{ ok: true }>('/api/reset', { method: 'POST' }),
};