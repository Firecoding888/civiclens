'use client';

import { useLenis } from 'lenis/react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';

export interface ModalScrollLockContextValue {
  lock: () => void;
  unlock: () => void;
}

const ModalScrollLockContext = createContext<ModalScrollLockContextValue | null>(null);

export function ModalScrollLockProvider({ children }: { children: React.ReactNode }) {
  const lockCountRef = useRef<number>(0);
  const lenis = useLenis();
  const lenisRef = useRef(lenis);

  useEffect(() => {
    const previousLenis = lenisRef.current;
    lenisRef.current = lenis;
    if (previousLenis !== lenis && lenis && lockCountRef.current > 0) {
      lenis.stop();
    }
  }, [lenis]);

  const lock = useCallback(() => {
    const previous = lockCountRef.current;
    lockCountRef.current = previous + 1;
    if (previous === 0) {
      lenisRef.current?.stop();
    }
  }, []);

  const unlock = useCallback(() => {
    const previous = lockCountRef.current;
    const next = Math.max(0, previous - 1);
    lockCountRef.current = next;
    if (previous === 1 && next === 0) {
      lenisRef.current?.start();
    }
  }, []);

  const value = useMemo<ModalScrollLockContextValue>(() => ({ lock, unlock }), [lock, unlock]);

  return (
    <ModalScrollLockContext.Provider value={value}>{children}</ModalScrollLockContext.Provider>
  );
}

export function useModalScrollLockContext(): ModalScrollLockContextValue {
  const ctx = useContext(ModalScrollLockContext);
  if (!ctx) {
    throw new Error('useModalScrollLockContext must be used within a ModalScrollLockProvider');
  }
  return ctx;
}

export function useModalScrollLock(isOpen: boolean): void {
  const ctx = useContext(ModalScrollLockContext);

  useEffect(() => {
    if (!isOpen || !ctx) return;
    ctx.lock();
    return () => {
      ctx.unlock();
    };
  }, [isOpen, ctx]);
}
