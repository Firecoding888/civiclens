'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import {
  PublicSessionUserSchema,
  type PublicSessionUser,
} from '@/core/domain/auth';

export type AuthMode = 'local' | 'cognito';

export interface AuthSessionContextValue {
  user: PublicSessionUser | null;
  authMode: AuthMode;
  setUser: (next: PublicSessionUser | null) => void;
  updateHideNamePubliclyLocally: (next: boolean) => void;
  refreshSession: () => Promise<PublicSessionUser | null>;
}

const AuthSessionContext = createContext<AuthSessionContextValue | null>(null);

export interface AuthSessionProviderProps {
  initialUser: PublicSessionUser | null;
  authMode: AuthMode;
  children: React.ReactNode;
}

export function AuthSessionProvider({
  initialUser,
  authMode: initialAuthMode,
  children,
}: AuthSessionProviderProps) {
  const initialUserKey = initialUser ? JSON.stringify(initialUser) : 'null';

  const [user, setUserState] = useState<PublicSessionUser | null>(initialUser);
  const [prevUserKey, setPrevUserKey] = useState<string>(initialUserKey);

  const [authMode, setAuthMode] = useState<AuthMode>(initialAuthMode);
  const [prevAuthMode, setPrevAuthMode] = useState<AuthMode>(initialAuthMode);

  if (prevUserKey !== initialUserKey) {
    setPrevUserKey(initialUserKey);
    setUserState(initialUser);
  }

  if (prevAuthMode !== initialAuthMode) {
    setPrevAuthMode(initialAuthMode);
    setAuthMode(initialAuthMode);
  }

  const setUser = useCallback((next: PublicSessionUser | null) => {
    setUserState(next);
  }, []);

  const updateHideNamePubliclyLocally = useCallback((next: boolean) => {
    setUserState((current) =>
      current ? { ...current, hideNamePublicly: next } : null,
    );
  }, []);

  const refreshSession = useCallback(async (): Promise<PublicSessionUser | null> => {
    try {
      const response = await fetch('/api/auth/session', {
        method: 'GET',
        cache: 'no-store',
      });
      if (!response.ok) {
        return null;
      }
      const data = (await response.json()) as {
        user?: unknown;
        authMode?: unknown;
      };

      if (data.authMode === 'local' || data.authMode === 'cognito') {
        setAuthMode(data.authMode);
      }

      if (data.user === null || data.user === undefined) {
        setUserState(null);
        return null;
      }

      const parsed = PublicSessionUserSchema.safeParse(data.user);
      if (parsed.success) {
        setUserState(parsed.data);
        return parsed.data;
      }
      return null;
    } catch {
      return null;
    }
  }, []);

  const value = useMemo<AuthSessionContextValue>(
    () => ({
      user,
      authMode,
      setUser,
      updateHideNamePubliclyLocally,
      refreshSession,
    }),
    [user, authMode, setUser, updateHideNamePubliclyLocally, refreshSession],
  );

  return (
    <AuthSessionContext.Provider value={value}>
      {children}
    </AuthSessionContext.Provider>
  );
}

export function useAuthSession(): AuthSessionContextValue {
  const ctx = useContext(AuthSessionContext);
  if (!ctx) {
    throw new Error('useAuthSession must be used within an AuthSessionProvider');
  }
  return ctx;
}
