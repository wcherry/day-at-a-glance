/** webOS's service bus. Pages reach it through one object the TV injects. */
interface Bridge {
  onservicecallback: (message: string) => void;
  call(uri: string, payload: string): void;
  cancel(): void;
}
declare global {
  interface Window {
    PalmServiceBridge?: new () => Bridge;
    PalmSystem?: { platformBack?: () => void };
    webOSSystem?: { platformBack?: () => void };
  }
}

export class BusError extends Error {
  readonly code: number | undefined;
  constructor(code: number | undefined, text: string) {
    super(text);
    this.name = 'BusError';
    this.code = code;
  }
}

export type Answer = { returnValue?: boolean; errorCode?: number; errorText?: string } & Record<string, unknown>;

export function call(uri: string, parameters: object = {}, waitMillis = 10_000): Promise<Answer> {
  return new Promise((resolve, reject) => {
    if (!window.PalmServiceBridge) return reject(new BusError(undefined, 'This app runs on an LG TV.'));
    const bridge = new window.PalmServiceBridge();
    // Also keeps the bridge referenced: one that is collected stops answering.
    const finish = (f: () => void) => { clearTimeout(late); f(); bridge.cancel(); };
    const late = setTimeout(() => finish(() => reject(new BusError(undefined, 'The TV did not answer.'))), waitMillis);
    bridge.onservicecallback = (message) => finish(() => {
      let answer: Answer;
      try { answer = JSON.parse(message); } catch { return reject(new BusError(undefined, 'The TV gave an unreadable answer.')); }
      if (answer.returnValue === false || answer.errorCode) reject(new BusError(answer.errorCode, answer.errorText ?? 'The TV refused.'));
      else resolve(answer);
    });
    bridge.call(`luna://${uri}`, JSON.stringify(parameters));
  });
}

/** Leaves the app for the TV's home screen, as Back must on an app's first screen. */
export function leaveApp(): void {
  (window.webOSSystem ?? window.PalmSystem)?.platformBack?.();
}
