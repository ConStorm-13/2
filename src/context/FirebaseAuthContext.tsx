import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { checkUserIsAdmin } from '../services/bazaarFirestore';

interface FirebaseAuthContextValue {
  authReady: boolean;
  user: User | null;
  isAdmin: boolean;
  checkingRole: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshAdminStatus: () => Promise<void>;
}

const FirebaseAuthContext = createContext<FirebaseAuthContextValue | null>(null);

export function FirebaseAuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingRole, setCheckingRole] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const verifyAdminRole = useCallback(async (currentUser: User | null) => {
    if (!currentUser) {
      setIsAdmin(false);
      setCheckingRole(false);
      return;
    }
    setCheckingRole(true);
    try {
      const ok = await checkUserIsAdmin(currentUser);
      setIsAdmin(ok);
    } catch (err) {
      console.error('Admin role verification failed:', err);
      setIsAdmin(false);
    } finally {
      setCheckingRole(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setAuthError(null);
      void verifyAdminRole(nextUser);
    });
    return unsubscribe;
  }, [verifyAdminRole]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Anmeldung abgebrochen.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Popup wurde vom Browser blockiert. Bitte Popups für diese Seite erlauben.');
      } else {
        setAuthError(
          err instanceof Error ? err.message : 'Google-Anmeldung fehlgeschlagen.',
        );
      }
    }
  }, []);

  const logout = useCallback(async () => {
    setAuthError(null);
    try {
      await signOut(auth);
      setIsAdmin(false);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Abmeldung fehlgeschlagen.');
    }
  }, []);

  const refreshAdminStatus = useCallback(async () => {
    await verifyAdminRole(auth.currentUser);
  }, [verifyAdminRole]);

  return (
    <FirebaseAuthContext.Provider
      value={{
        authReady,
        user,
        isAdmin,
        checkingRole,
        authError,
        signInWithGoogle,
        logout,
        refreshAdminStatus,
      }}
    >
      {children}
    </FirebaseAuthContext.Provider>
  );
}

export function useFirebaseAuth(): FirebaseAuthContextValue {
  const ctx = useContext(FirebaseAuthContext);
  if (!ctx) {
    throw new Error('useFirebaseAuth must be used inside FirebaseAuthProvider');
  }
  return ctx;
}
