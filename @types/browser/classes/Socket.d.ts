import type AppRoot from "./AppRoot.d.js";

export interface SocketInterface {
  /** The active WebSocket instance */
  ws: WebSocket | null;

  /** Reference to the application root */
  root: AppRoot;

  /** The number of attempted reconnections after disconnection */
  reconnectAttempts: number;

  /** Maximum number of allowed reconnection attempts */
  maxReconnectAttempts: number;

  /** Interval between reconnection attempts in milliseconds */
  reconnectInterval: number;

  /** Establishes a new WebSocket connection and sets up event handlers */
  connect(): void;

  /** Attempts to reconnect the WebSocket connection */
  tryReconnect(): void;
}

/** Hot reload connection to the development server. There is one instance per page. */
declare class Socket implements SocketInterface {
  /** The only instance, returned again by every `new Socket()` */
  static instance: Socket | null;

  ws: WebSocket | null;
  root: AppRoot;
  reconnectAttempts: number;
  maxReconnectAttempts: number;
  reconnectInterval: number;

  constructor(root: AppRoot);

  connect(): void;
  tryReconnect(): void;
}

export default Socket;
