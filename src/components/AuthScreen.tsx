import React, { useState } from 'react';
import { ArrowRight, KeyRound, Mail, RefreshCw, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const AuthScreen: React.FC = () => {
  const {
    firebaseUser,
    needsVerification,
    accessDeniedReason,
    signInWithGoogle,
    signInWithEmail,
    registerInvitedAccount,
    requestPasswordReset,
    resendVerificationEmail,
    refreshVerificationStatus,
    logout,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const mapAuthError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('auth/operation-not-allowed')) {
      return 'O provedor E-mail/Senha ainda não foi ativado no Console do Firebase. Utilize o botão "Entrar com Google" ou ative E-mail/Senha em Authentication > Sign-in method.';
    }
    if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password') || msg.includes('auth/user-not-found')) {
      return 'E-mail ou senha incorretos.';
    }
    if (msg.includes('auth/weak-password')) {
      return 'A senha deve ter pelo menos 6 caracteres.';
    }
    if (msg.includes('auth/email-already-in-use')) {
      return 'Este e-mail já possui conta cadastrada. Tente fazer login ou recuperar a senha.';
    }
    if (msg.includes('auth/unauthorized-domain')) {
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      return `O domínio "${host}" ainda não está autorizado no Firebase Authentication. Adicione-o no Console do Firebase em Authentication > Settings > Authorized domains.`;
    }
    if (msg.includes('auth/popup-blocked')) {
      return 'O navegador bloqueou a janela de login do Google. Libere pop-ups para este site e tente novamente.';
    }
    if (msg.includes('auth/popup-closed-by-user')) {
      return 'Janela de login fechada antes da conclusão.';
    }
    return msg;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
      } else if (mode === 'register') {
        await registerInvitedAccount(email, password, displayName);
        setInfoMsg('Conta criada! Enviamos um link de confirmação para o seu e-mail.');
      } else {
        await requestPasswordReset(email);
        setInfoMsg('E-mail de recuperação enviado. Verifique sua caixa de entrada.');
      }
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  if (needsVerification && firebaseUser) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
            <Mail className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Confirme seu e-mail</h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Para segurança da operação técnica, enviamos um link de verificação para{' '}
              <strong className="text-slate-900">{firebaseUser.email}</strong>. Confirme o link e clique abaixo.
            </p>
          </div>
          {infoMsg && <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">{infoMsg}</p>}
          {errorMsg && <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">{errorMsg}</p>}
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={refreshVerificationStatus}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium px-4"
            >
              <RefreshCw className="w-4 h-4" />
              Já confirmei meu e-mail
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  await resendVerificationEmail();
                  setInfoMsg('E-mail de verificação reenviado.');
                } catch (err) {
                  setErrorMsg(mapAuthError(err));
                }
              }}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50"
            >
              Reenviar e-mail
            </button>
            <button
              type="button"
              onClick={logout}
              className="w-full min-h-[44px] rounded-xl text-slate-500 text-sm font-medium hover:text-slate-800"
            >
              Sair desta conta
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (accessDeniedReason) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-xl bg-red-50 text-red-700 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Acesso não autorizado</h1>
            <p className="mt-1.5 text-sm text-slate-600">{accessDeniedReason}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full min-h-[44px] rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
          >
            Trocar de conta
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center p-4 sm:p-6 pt-safe pb-safe">
      <div className="w-full max-w-md mx-auto bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0">
            <img src="/mark-app-180.png" alt="Gestão Técnica" className="w-full h-full object-cover" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Gestão Técnica</h1>
            <p className="text-xs text-slate-500">Suporte em campo, patrimônio e infraestrutura</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={busy}
          className="w-full min-h-[48px] flex items-center justify-center gap-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium px-4 transition-colors disabled:opacity-60"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
            />
          </svg>
          Entrar com Google
        </button>

        <div className="relative my-5">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-200" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-white px-3 text-slate-500">ou acesse com e-mail e senha</span>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl mb-4">
          <button
            type="button"
            onClick={() => { setMode('login'); setErrorMsg(null); setInfoMsg(null); }}
            className={`flex-1 min-h-[38px] text-xs font-medium rounded-lg transition-colors ${
              mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setErrorMsg(null); setInfoMsg(null); }}
            className={`flex-1 min-h-[38px] text-xs font-medium rounded-lg transition-colors ${
              mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Ativar convite
          </button>
          <button
            type="button"
            onClick={() => { setMode('reset'); setErrorMsg(null); setInfoMsg(null); }}
            className={`flex-1 min-h-[38px] text-xs font-medium rounded-lg transition-colors ${
              mode === 'reset' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Recuperar
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
            {errorMsg}
          </div>
        )}
        {infoMsg && (
          <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">
            {infoMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <>
              <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3">
                Use o mesmo e-mail já autorizado pelo administrador para definir sua senha e confirmar sua conta.
              </p>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nome completo</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ex.: Carlos Silva"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">E-mail corporativo</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tecnico@empresa.com.br"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {mode !== 'reset' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Senha</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium px-4 transition-colors disabled:opacity-60"
          >
            {mode === 'reset' ? <KeyRound className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
            <span>
              {busy
                ? 'Processando...'
                : mode === 'login'
                ? 'Acessar sistema'
                : mode === 'register'
                ? 'Criar acesso autorizado'
                : 'Enviar link de recuperação'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};
