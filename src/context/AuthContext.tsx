import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType, testConnection } from '../lib/firebase';
import { ensureSystemDefaultsSeeded } from '../lib/seedDefaults';
import { buildDefaultPermissions, type AppUser, type PermissionKey } from '../types';

const BOOTSTRAP_ADMIN_EMAIL = 'entrepostoptn@gmail.com';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  currentUser: AppUser | null;
  authLoading: boolean;
  needsVerification: boolean;
  accessDeniedReason: string | null;
  hasPermission: (key: PermissionKey) => boolean;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerInvitedAccount: (email: string, password: string, name: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  changeOwnPassword: (newPassword: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [accessDeniedReason, setAccessDeniedReason] = useState<string | null>(null);

  useEffect(() => {
    let unsubUserDoc: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (unsubUserDoc) {
        unsubUserDoc();
        unsubUserDoc = null;
      }

      setFirebaseUser(fbUser);
      setAccessDeniedReason(null);

      if (!fbUser) {
        setCurrentUser(null);
        setNeedsVerification(false);
        setAuthLoading(false);
        return;
      }

      if (!fbUser.emailVerified) {
        setNeedsVerification(true);
        setCurrentUser(null);
        setAuthLoading(false);
        return;
      }

      setNeedsVerification(false);
      setAuthLoading(true);
      void testConnection();

      const userRef = doc(db, 'users', fbUser.uid);

      try {
        const existingSnap = await getDoc(userRef);
        if (!existingSnap.exists()) {
          const emailLower = (fbUser.email || '').toLowerCase();
          const now = new Date().toISOString();

          if (emailLower === BOOTSTRAP_ADMIN_EMAIL) {
            const adminPayload = {
              uid: fbUser.uid,
              email: emailLower,
              displayName: (fbUser.displayName || 'Administrador Principal').slice(0, 120),
              role: 'admin' as const,
              active: true,
              permissions: buildDefaultPermissions('admin'),
              createdAt: now,
              updatedAt: now,
            };
            await setDoc(userRef, adminPayload);
          } else if (emailLower) {
            const inviteRef = doc(db, 'userInvites', emailLower);
            const inviteSnap = await getDoc(inviteRef);
            if (inviteSnap.exists()) {
              const inv = inviteSnap.data();
              await setDoc(userRef, {
                uid: fbUser.uid,
                email: emailLower,
                displayName: (fbUser.displayName || inv.displayName || emailLower).slice(0, 120),
                role: inv.role || 'technician',
                ...(inv.employeeId ? { employeeId: inv.employeeId } : {}),
                active: inv.active ?? true,
                permissions: inv.permissions || buildDefaultPermissions(inv.role || 'technician'),
                createdAt: now,
                updatedAt: now,
              });
            } else {
              setAccessDeniedReason(
                `O e-mail ${emailLower} ainda não foi autorizado pelo administrador. Solicite a liberação do seu acesso no módulo Usuários.`
              );
              setCurrentUser(null);
              setAuthLoading(false);
              return;
            }
          }
        }

        unsubUserDoc = onSnapshot(
          userRef,
          (snap) => {
            if (!snap.exists()) {
              setCurrentUser(null);
              setAuthLoading(false);
              return;
            }
            const data = snap.data() as Omit<AppUser, 'id'>;
            const loadedUser: AppUser = { id: snap.id, ...data };
            if (!loadedUser.active) {
              setAccessDeniedReason('Sua conta está desativada no sistema. Contate o administrador.');
              setCurrentUser(null);
            } else {
              setAccessDeniedReason(null);
              setCurrentUser(loadedUser);
              if (loadedUser.role === 'admin' || loadedUser.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL) {
                ensureSystemDefaultsSeeded(true).catch((e) =>
                  console.warn('Falha ao inicializar padrões do sistema:', e)
                );
              }
            }
            setAuthLoading(false);
          },
          (err) => {
            handleFirestoreError(err, OperationType.GET, `users/${fbUser.uid}`);
          }
        );
      } catch (err) {
        console.error('Erro ao carregar perfil do usuário:', err);
        setAccessDeniedReason('Não foi possível validar suas permissões de acesso no servidor.');
        setAuthLoading(false);
      }
    });

    return () => {
      unsubAuth();
      if (unsubUserDoc) unsubUserDoc();
    };
  }, []);

  const isAdmin = Boolean(
    currentUser &&
      currentUser.active &&
      (currentUser.role === 'admin' || currentUser.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL)
  );

  const hasPermission = (key: PermissionKey): boolean => {
    if (!currentUser || !currentUser.active) return false;
    if (isAdmin) return true;
    const explicit = currentUser.permissions?.[key];
    if (explicit !== undefined) return Boolean(explicit);
    if (key === 'viewPendencies') {
      return Boolean(
        currentUser.permissions?.viewServiceOrders ||
          currentUser.permissions?.createServiceOrders ||
          currentUser.permissions?.editServiceOrders
      );
    }
    if (key === 'managePendencies') {
      return Boolean(
        currentUser.permissions?.createServiceOrders ||
          currentUser.permissions?.editServiceOrders
      );
    }
    return false;
  };

  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await signInWithPopup(auth, provider);
  };

  const signInWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const registerInvitedAccount = async (email: string, password: string, name: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (name.trim()) {
      await updateProfile(cred.user, { displayName: name.trim() });
    }
    await sendEmailVerification(cred.user);
  };

  const requestPasswordReset = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const changeOwnPassword = async (newPassword: string) => {
    if (!auth.currentUser) throw new Error('Usuário não autenticado.');
    await updatePassword(auth.currentUser, newPassword);
  };

  const resendVerificationEmail = async () => {
    if (!auth.currentUser) throw new Error('Usuário não autenticado.');
    await sendEmailVerification(auth.currentUser);
  };

  const refreshVerificationStatus = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    setFirebaseUser(refreshed);
    if (refreshed.emailVerified) {
      setNeedsVerification(false);
      // Force reload trigger by re-checking token
      await refreshed.getIdToken(true);
      window.location.reload();
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        currentUser,
        authLoading,
        needsVerification,
        accessDeniedReason,
        hasPermission,
        isAdmin,
        signInWithGoogle,
        signInWithEmail,
        registerInvitedAccount,
        requestPasswordReset,
        changeOwnPassword,
        resendVerificationEmail,
        refreshVerificationStatus,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser utilizado dentro de AuthProvider');
  return ctx;
}
