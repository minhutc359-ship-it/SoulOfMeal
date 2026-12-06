export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export type JsonObject = { [key: string]: Json };

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

export function isJson(value: unknown): value is Json {
  return value === null || typeof value === 'string' || typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value)) ||
    (Array.isArray(value) && value.every(isJson)) ||
    (isRecord(value) && Object.values(value).every(isJson));
}

export const isJsonObject = (value: unknown): value is JsonObject => isRecord(value) && isJson(value);
export const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;
export const isId = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z0-9][a-z0-9_.-]{0,127}$/i.test(value) && !Object.hasOwn(Object.prototype, value);

export function canonicalJson(value: Json): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key =>
      `${JSON.stringify(key)}:${canonicalJson(value[key]!)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

export function checksum(value: Json): string {
  const data = canonicalJson(value);
  let hash = 2166136261;
  for (let i = 0; i < data.length; i++) hash = Math.imul(hash ^ data.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export interface Command {
  id: string;
  attemptId: string;
  tick?: number;
  actionSeq?: number;
  type: string;
  actorId?: string;
  payload: JsonObject;
}

export function isCommand(value: unknown): value is Command {
  return isRecord(value) && isId(value.id) && isId(value.attemptId) && isId(value.type) &&
    (value.actorId === undefined || isId(value.actorId)) &&
    (value.tick === undefined || isCount(value.tick)) &&
    (value.actionSeq === undefined || isCount(value.actionSeq)) && isJsonObject(value.payload);
}

export interface GameEvent {
  eventId: string;
  attemptId: string;
  modeId: string;
  rulesVersion: number;
  seq: number;
  tick?: number;
  actionSeq?: number;
  type: string;
  sourceId?: string;
  targetId?: string;
  payload: JsonObject;
}

export interface ModeDefinition<State extends JsonObject = JsonObject> {
  id: string;
  version: number;
  bundleIds: readonly string[];
  unlock(context: Readonly<JsonObject>): { allowed: true } | { allowed: false; reason: string };
  create(seed: number, snapshot?: Readonly<State>): State;
  validate(command: Readonly<Command>, state: Readonly<State>): boolean;
  apply(state: Readonly<State>, command: Readonly<Command>): State;
  step(state: Readonly<State>, ticks: number): State;
  result(state: Readonly<State>): JsonObject | null;
  dispose(): void;
}
