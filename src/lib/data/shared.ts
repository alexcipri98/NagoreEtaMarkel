import type { ErrorHandler, Unsubscribe } from "./repository";

interface Channel<T> {
  listeners: Set<{ cb: (value: T) => void; onError?: ErrorHandler }>;
  value?: T;
  stop?: Unsubscribe;
  timer?: ReturnType<typeof setTimeout>;
}

const channels = new Map<string, Channel<unknown>>();

export function shared<T>(
  key: string,
  start: (emit: (value: T) => void, fail: (error: Error) => void) => Unsubscribe,
  cb: (value: T) => void,
  onError?: ErrorHandler,
  lingerMs = 300_000,
): Unsubscribe {
  let channel = channels.get(key) as Channel<T> | undefined;
  if (!channel) {
    const created: Channel<T> = { listeners: new Set() };
    channels.set(key, created as Channel<unknown>);
    created.stop = start(
      (value) => {
        created.value = value;
        created.listeners.forEach((l) => l.cb(value));
      },
      (error) => {
        created.listeners.forEach((l) => l.onError?.(error));
        created.stop?.();
        channels.delete(key);
      },
    );
    channel = created;
  }
  clearTimeout(channel.timer);
  const listener = { cb, onError };
  channel.listeners.add(listener);
  if (channel.value !== undefined) cb(channel.value);
  const current = channel;
  return () => {
    current.listeners.delete(listener);
    if (current.listeners.size) return;
    current.timer = setTimeout(() => {
      if (current.listeners.size) return;
      current.stop?.();
      channels.delete(key);
    }, lingerMs);
  };
}
