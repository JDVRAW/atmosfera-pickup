import "server-only";
import { EventEmitter } from "node:events";

/** In-process pub/sub that pushes order changes to open SSE streams. */
const g = globalThis as unknown as { __atmBus?: EventEmitter };
export const bus = (g.__atmBus ??= new EventEmitter().setMaxListeners(0));

export const emitOrder = (orderId: string, storeId: string) => {
  bus.emit(`order:${orderId}`);
  bus.emit(`store:${storeId}`);
  bus.emit("orders");
};
