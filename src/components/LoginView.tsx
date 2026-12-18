import { useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, ShieldCheck } from 'lucide-react';
import { AgencySettings, UserAccount } from '../types/surat';

interface LoginViewProps {
  users: UserAccount[];
  agency: AgencySettings;
  onLoginSuccess: (user: UserAccount) => void;
}

export function LoginView({ users, agency, onLoginSuccess }: LoginViewProps) {
  const [nipInput, setNipInput] = useState(users[0]?.nip ?? '');
  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const normalizeNip = (val: string) => val.replace(/\s+/g, '').trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nip: nipInput, pin: pinInput }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(data?.error ?? 'NIP atau PIN tidak sesuai.');
        return;
      }
      onLoginSuccess(data as UserAccount);
    } catch {
      setErrorMsg('Tidak dapat terhubung ke server. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickFill = (user: UserAccount) => {
    setNipInput(user.nip);
    setPinInput('1234');
    setErrorMsg('');
  };

  return (
    <div className="grid min-h-screen bg-slate-50 lg:grid-cols-12">
      {/* Left Institutional Panel */}
      <div className="flex flex-col justify-between bg-slate-900 px-8 py-10 text-slate-100 sm:px-12 lg:col-span-5 lg:py-14">
        <div>
          <div className="text-xs font-medium text-slate-400">
            {agency.indukInstansi}
          </div>
          <div className="mt-1 font-display text-lg font-bold text-white">
            {agency.namaInstansi}
          </div>
        </div>

        <div className="my-10 lg:my-0">
          <h1 className="font-display text-3xl font-bold tracking-tight text-white text-balance sm:text-4xl">
            Sistem Pencatatan & Arsip Surat Dinas
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300">
            Kelola registrasi surat masuk dan keluar dengan penomoran klasifikasi otomatis,
            pemindaian dokumen asli terverifikasi SHA-256, tanda tangan elektronik, serta kontrol
            akses arsip berbasis jabatan.
          </p>

          <div className="mt-8 space-y-3 border-t border-slate-800 pt-6 text-xs text-slate-300">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-blue-300" />
              <span>Pembatasan arsip Rahasia otomatis sesuai jabatan struktural</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Lock className="h-4 w-4 shrink-0 text-blue-300" />
              <span>Verifikasi integritas SHA-256 untuk scan dokumen & TTD digital</span>
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-400">
          {agency.alamat} · {agency.kota}
        </div>
      </div>

      {/* Right Login Form Panel */}
      <div className="flex items-center justify-center px-6 py-10 sm:px-12 lg:col-span-7">
        <div className="w-full max-w-md space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Masuk ke E-Surat Dinas
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Gunakan NIP dan PIN jabatan Anda untuk mengakses arsip surat dinas.
              </p>
            </div>

            {errorMsg && (
              <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="login-nip"
                  className="block text-xs font-semibold text-slate-700"
                >
                  NIP Pegawai
                </label>
                <input
                  id="login-nip"
                  type="text"
                  value={nipInput}
                  onChange={(e) => setNipInput(e.target.value)}
                  placeholder="Contoh: 19710412 199603 1 004"
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-800 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="login-pin"
                  className="block text-xs font-semibold text-slate-700"
                >
                  PIN Akses Jabatan
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="login-pin"
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="Masukkan PIN (standar demo: 1234)"
                    required
                    className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-3.5 pr-10 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-800 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((p) => !p)}
                    aria-label={showPin ? 'Sembunyikan PIN' : 'Lihat PIN'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-900"
              >
                <LogIn className="h-4 w-4" />
                Masuk ke Sistem
              </button>
            </form>
          </div>

          {/* Quick Account Selector for Demo Role Testing */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800">
                Akun Jabatan Tersedia (Klik untuk isi otomatis)
              </span>
              <span className="font-mono text-slate-500">PIN: 1234</span>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {users.map((u) => {
                const selected = normalizeNip(nipInput) === normalizeNip(u.nip);
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handleQuickFill(u)}
                    className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                      selected
                        ? 'border-blue-900 bg-blue-50/60'
                        : 'border-slate-200 bg-slate-50 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <div className="text-xs font-semibold text-blue-900">
                      {u.jabatanLabel}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-slate-800">{u.name}</div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                      {u.nip}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
