import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

// Minimal renderHook without extra dependencies: mounts a component that calls the hook.
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

export function renderHook<P, R>(hook: (props: P) => R, initialProps?: P) {
  const result: { current: R } = { current: undefined as R };
  const container = document.createElement('div');
  const root = createRoot(container);
  const Probe = (props: { p: P }) => {
    result.current = hook(props.p);
    return null;
  };
  act(() => root.render(createElement(Probe, { p: initialProps as P })));
  return {
    result,
    rerender: (props: P) => act(() => root.render(createElement(Probe, { p: props }))),
    unmount: () => act(() => root.unmount()),
  };
}
