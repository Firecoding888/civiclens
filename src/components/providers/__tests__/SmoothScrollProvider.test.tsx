import { render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const hoisted = vi.hoisted(() => {
  const tickerAdd = vi.fn();
  const tickerRemove = vi.fn();
  const lagSmoothing = vi.fn();
  const registerPlugin = vi.fn();
  const scrollTriggerUpdate = vi.fn();
  const scrollTriggerRefresh = vi.fn();
  const lenisReset = vi.fn();
  const lenisScrollTo = vi.fn();
  const lenisRaf = vi.fn();
  let capturedOptions: unknown;
  let capturedLenisRenderCount = 0;

  return {
    tickerAdd,
    tickerRemove,
    lagSmoothing,
    registerPlugin,
    scrollTriggerUpdate,
    scrollTriggerRefresh,
    lenisReset,
    lenisScrollTo,
    lenisRaf,
    getCapturedOptions: () => capturedOptions,
    setCapturedOptions: (opts: unknown) => {
      capturedOptions = opts;
    },
    getRenderCount: () => capturedLenisRenderCount,
    incRenderCount: () => {
      capturedLenisRenderCount += 1;
    },
    resetRenderCount: () => {
      capturedLenisRenderCount = 0;
    },
  };
});

vi.mock('gsap', () => ({
  default: {
    registerPlugin: hoisted.registerPlugin,
    ticker: {
      add: hoisted.tickerAdd,
      remove: hoisted.tickerRemove,
      lagSmoothing: hoisted.lagSmoothing,
    },
  },
}));

vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: {
    update: hoisted.scrollTriggerUpdate,
    refresh: hoisted.scrollTriggerRefresh,
  },
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

vi.mock('lenis/react', async () => {
  const React = await import('react');
  const mockLenisInstance = {
    reset: hoisted.lenisReset,
    scrollTo: hoisted.lenisScrollTo,
    raf: hoisted.lenisRaf,
  };

  const ReactLenis = React.forwardRef(function MockReactLenis(
    props: { options?: unknown; children?: React.ReactNode },
    ref: React.ForwardedRef<{ lenis?: typeof mockLenisInstance }>,
  ) {
    hoisted.incRenderCount();
    hoisted.setCapturedOptions(props.options);
    React.useImperativeHandle(ref, () => ({ lenis: mockLenisInstance }), []);
    return React.createElement('div', { 'data-testid': 'react-lenis-wrapper' }, props.children);
  });

  function useLenis(callback?: () => void) {
    React.useEffect(() => {
      if (callback) {
        callback();
      }
    }, [callback]);
    return mockLenisInstance;
  }

  return {
    ReactLenis,
    useLenis,
  };
});

import { LENIS_OPTIONS, SmoothScrollProvider } from '../SmoothScrollProvider';

describe('SmoothScrollProvider', () => {
  beforeEach(() => {
    hoisted.resetRenderCount();
    hoisted.setCapturedOptions(undefined);
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });

  it('hoists LENIS_OPTIONS with single-RAF config and cleans up gsap.ticker across Strict Mode', () => {
    const { unmount } = render(
      <StrictMode>
        <SmoothScrollProvider>
          <div>Child Content</div>
        </SmoothScrollProvider>
      </StrictMode>,
    );

    expect(screen.getByTestId('react-lenis-wrapper')).toBeInTheDocument();
    expect(screen.getByText('Child Content')).toBeInTheDocument();

    expect(LENIS_OPTIONS).toEqual({
      autoRaf: false,
      duration: 1.1,
      wheelMultiplier: 0.9,
      respectReducedMotion: true,
      stopInertiaOnNavigate: true,
    });
    expect(hoisted.getCapturedOptions()).toBe(LENIS_OPTIONS);
    expect(hoisted.lagSmoothing).toHaveBeenCalledWith(0);
    expect(hoisted.scrollTriggerUpdate).toHaveBeenCalled();

    const addCountBeforeUnmount = hoisted.tickerAdd.mock.calls.length;
    const removeCountBeforeUnmount = hoisted.tickerRemove.mock.calls.length;
    expect(addCountBeforeUnmount).toBeGreaterThanOrEqual(1);
    expect(addCountBeforeUnmount - removeCountBeforeUnmount).toBe(1);

    unmount();

    expect(hoisted.tickerRemove.mock.calls.length).toBe(addCountBeforeUnmount);
  });

  it('falls back to native rendering and skips ReactLenis and gsap.ticker when prefers-reduced-motion matches', () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    hoisted.tickerAdd.mockClear();
    hoisted.tickerRemove.mockClear();

    render(
      <SmoothScrollProvider>
        <div>Reduced Motion Content</div>
      </SmoothScrollProvider>,
    );

    expect(screen.getByText('Reduced Motion Content')).toBeInTheDocument();
    expect(screen.queryByTestId('react-lenis-wrapper')).not.toBeInTheDocument();
    expect(hoisted.tickerRemove.mock.calls.length).toBe(hoisted.tickerAdd.mock.calls.length);
  });
});
