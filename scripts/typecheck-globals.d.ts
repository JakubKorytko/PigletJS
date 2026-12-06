// Globals that the framework adds at runtime, declared only for `npm run typecheck`.
interface Console {
  memory?: Record<string, string>;
  msg(path: string, ...args: any[]): void;
  printPigAscii(): Promise<void>;
  printPigAsciiSync(data: string): string;
  mLog(label: string, ...args: any[]): void;
  popLog(label: string): string;
  cls(cursor?: string): void;
  hideCursor(): void;
  showCursor(): void;
  pig(
    message: string,
    severity?: "info" | "warn" | "error",
    ...args: any[]
  ): void;
}

interface Window {
  pigletExtensionCallbacks?: any;
  pigletExtensionDebugRoot?: any;
  viewTransitionRunning?: any;
}
