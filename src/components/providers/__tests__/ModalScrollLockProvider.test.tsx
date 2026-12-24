import { act, render, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const hoisted = vi.hoisted(() => ({
  stop: vi.fn(),
  start: vi.fn(),
}));

vi.mock('lenis/react', () => ({
  useLenis: () => ({
    stop: hoisted.stop,
    start: hoisted.start,
  }),
}));

import {
  ModalScrollLockProvider,
  useModalScrollLock,
  useModalScrollLockContext,
} from '../ModalScrollLockProvider';

function LockConsumer({ open }: { open: boolean }) {
  useModalScrollLock(open);
  return null;
}

describe('ModalScrollLockProvider', () => {
  beforeEach(() => {
    hoisted.stop.mockClear();
    hoisted.start.mockClear();
  });

  it('ref-counts nested locks so stop runs on 0->1 and start runs only on 1->0', () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <ModalScrollLockProvider>{children}</ModalScrollLockProvider>
    );
    const { result } = renderHook(() => useModalScrollLockContext(), { wrapper });

    act(() => {
      result.current.lock();
    });
    expect(hoisted.stop).toHaveBeenCalledTimes(1);
    expect(hoisted.start).toHaveBeenCalledTimes(0);

    act(() => {
      result.current.lock();
    });
    expect(hoisted.stop).toHaveBeenCalledTimes(1);
    expect(hoisted.start).toHaveBeenCalledTimes(0);

    act(() => {
      result.current.unlock();
    });
    expect(hoisted.start).toHaveBeenCalledTimes(0);

    act(() => {
      result.current.unlock();
    });
    expect(hoisted.start).toHaveBeenCalledTimes(1);
  });

  it('clamps unlock count at 0 so extra unlocks cannot break subsequent locks', () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <ModalScrollLockProvider>{children}</ModalScrollLockProvider>
    );
    const { result } = renderHook(() => useModalScrollLockContext(), { wrapper });

    act(() => {
      result.current.unlock();
      result.current.unlock();
    });
    expect(hoisted.start).toHaveBeenCalledTimes(0);

    act(() => {
      result.current.lock();
    });
    expect(hoisted.stop).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.unlock();
    });
    expect(hoisted.start).toHaveBeenCalledTimes(1);
  });

  it('releases active lock cleanly when a component using useModalScrollLock unmounts', () => {
    const { rerender, unmount } = render(
      <ModalScrollLockProvider>
        <LockConsumer open={true} />
        <LockConsumer open={true} />
      </ModalScrollLockProvider>,
    );

    expect(hoisted.stop).toHaveBeenCalledTimes(1);
    expect(hoisted.start).toHaveBeenCalledTimes(0);

    rerender(
      <ModalScrollLockProvider>
        <LockConsumer open={true} />
        <LockConsumer open={false} />
      </ModalScrollLockProvider>,
    );
    expect(hoisted.start).toHaveBeenCalledTimes(0);

    unmount();
    expect(hoisted.start).toHaveBeenCalledTimes(1);
  });
});
