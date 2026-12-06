import { checksum, isCommand, isCount, isId, isJsonObject } from './contracts.ts';
import type { GameEvent, JsonObject, ModeDefinition } from './contracts.ts';

export class ModeRegistry {
  private readonly definitions = new Map<string, ModeDefinition>();

  register(definition: ModeDefinition) {
    if (!isId(definition.id) || !isCount(definition.version) || definition.version === 0 ||
        !Array.isArray(definition.bundleIds) || !definition.bundleIds.every(isId) ||
        ![definition.unlock, definition.create, definition.validate, definition.apply,
          definition.step, definition.result, definition.dispose].every(method => typeof method === 'function')) {
      throw new Error('Invalid mode definition');
    }
    if (this.definitions.has(definition.id)) throw new Error(`Mode already exists: ${definition.id}`);
    this.definitions.set(definition.id, definition);
  }

  list(context: JsonObject) {
    return [...this.definitions.values()].map(mode => ({ id: mode.id, version: mode.version,
      bundleIds: [...mode.bundleIds], access: mode.unlock(structuredClone(context)) }));
  }

  start({ modeId, attemptId, seed, context, emit }: {
    modeId: string; attemptId: string; seed: number; context: JsonObject; emit?: (event: GameEvent) => void;
  }) {
    const mode = this.definitions.get(modeId);
    if (!mode) throw new Error(`Unknown mode: ${modeId}`);
    if (!isId(attemptId) || !isCount(seed) || !isJsonObject(context)) throw new Error('Invalid attempt');
    const access = mode.unlock(structuredClone(context));
    if (!access.allowed) throw new Error(access.reason);
    return new ModeSession(mode, attemptId, seed, emit);
  }
}

export class ModeSession {
  private state: JsonObject;
  private readonly commandIds = new Set<string>();
  private outcome: JsonObject | null = null;
  private disposed = false;
  private seq = 0;

  private readonly mode: ModeDefinition;
  readonly id: string;
  private readonly emit: (event: GameEvent) => void;

  constructor(mode: ModeDefinition, id: string, seed: number, emit: (event: GameEvent) => void = () => {}) {
    this.mode = mode;
    this.id = id;
    this.emit = emit;
    this.state = this.checkState(mode.create(seed));
    this.publish('mode_started', { seed });
    this.checkOutcome();
  }

  get snapshot() { return structuredClone(this.state); }

  get result() {
    return this.outcome === null ? null : {
      outcome: structuredClone(this.outcome),
      resultHash: checksum(this.outcome),
      rulesVersion: this.mode.version,
    };
  }

  dispatch(command: unknown) {
    if (this.disposed || this.outcome !== null || !isCommand(command) || command.attemptId !== this.id ||
        this.commandIds.has(command.id) || this.commandIds.size >= 100_000) return false;
    const input = structuredClone(command);
    if (!this.mode.validate(input, this.snapshot)) return false;
    this.state = this.checkState(this.mode.apply(this.snapshot, input));
    this.commandIds.add(command.id);
    this.checkOutcome();
    return true;
  }

  step(ticks: number) {
    if (this.disposed || this.outcome !== null || !isCount(ticks) || ticks < 1 || ticks > 10) return;
    this.state = this.checkState(this.mode.step(this.snapshot, ticks));
    this.checkOutcome();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.commandIds.clear();
    this.mode.dispose();
  }

  private checkState(value: JsonObject) {
    if (!isJsonObject(value)) throw new Error('Invalid mode state');
    return structuredClone(value);
  }

  private checkOutcome() {
    const outcome = this.mode.result(this.snapshot);
    if (outcome === null) return;
    this.outcome = this.checkState(outcome);
    this.publish('mode_finished', { resultHash: checksum(this.outcome) });
  }

  private publish(type: string, payload: JsonObject) {
    const seq = ++this.seq;
    this.emit({ eventId: `${this.id}:${seq}`, attemptId: this.id, modeId: this.mode.id,
      rulesVersion: this.mode.version, seq, type, payload });
  }
}
