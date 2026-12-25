export type BlockPattern =
  | "reversal"
  | "stop_rotation"
  | "acceleration"
  | "constant";

export type BlockDirection = "right" | "left";

export interface BlockDefinition {
  id: string;
  name: string;
  color: string;
  builtIn: boolean;
  speed: number;
  pattern: BlockPattern;
  restDurationSec: number;
  restFrequency: number;
  restJitterEnabled: boolean;
  reversalFrequency: number;
  reversalJitterEnabled: boolean;
  silenceMoves: boolean;
  lowSpeed: number;
  highSpeed: number;
  accelerationIntervalSec: number;
  direction: BlockDirection;
  smoothAcceleration: boolean;
}

export interface BlockSettingsFile {
  version: 1;
  definitions: BlockDefinition[];
}

export const MAX_BLOCK_DEFINITIONS = 200;
export const STOP_DEFINITION_ID = "builtin-stop";
export const TEASE_DEFINITION_ID = "builtin-tease";
export const NORMAL_DEFINITION_ID = "builtin-normal";
export const CLIMAX_DEFINITION_ID = "builtin-climax";
export const FINISH_DEFINITION_ID = "builtin-finish";

const stopDefinition: BlockDefinition = {
  id: STOP_DEFINITION_ID,
  name: "停止",
  color: "#9A9A94",
  builtIn: true,
  speed: 0,
  pattern: "constant",
  restDurationSec: 0,
  restFrequency: 0,
  restJitterEnabled: true,
  reversalFrequency: 0,
  reversalJitterEnabled: true,
  silenceMoves: false,
  lowSpeed: 0,
  highSpeed: 0,
  accelerationIntervalSec: 1,
  direction: "right",
  smoothAcceleration: false,
};

export const BUILTIN_BLOCK_DEFINITIONS: readonly BlockDefinition[] = [
  stopDefinition,
  {
    id: TEASE_DEFINITION_ID,
    name: "焦らし",
    color: "#F2C8A8",
    builtIn: true,
    speed: 35,
    pattern: "reversal",
    restDurationSec: 2,
    restFrequency: 20,
    restJitterEnabled: true,
    reversalFrequency: 3,
    reversalJitterEnabled: true,
    silenceMoves: false,
    lowSpeed: 40,
    highSpeed: 80,
    accelerationIntervalSec: 1,
    direction: "right",
    smoothAcceleration: false,
  },
  {
    id: NORMAL_DEFINITION_ID,
    name: "通常",
    color: "#E8A06F",
    builtIn: true,
    speed: 50,
    pattern: "reversal",
    restDurationSec: 1,
    restFrequency: 35,
    restJitterEnabled: true,
    reversalFrequency: 4,
    reversalJitterEnabled: true,
    silenceMoves: false,
    lowSpeed: 40,
    highSpeed: 80,
    accelerationIntervalSec: 1,
    direction: "right",
    smoothAcceleration: false,
  },
  {
    id: CLIMAX_DEFINITION_ID,
    name: "クライマックス",
    color: "#D98B75",
    builtIn: true,
    speed: 70,
    pattern: "reversal",
    restDurationSec: 0.5,
    restFrequency: 50,
    restJitterEnabled: true,
    reversalFrequency: 5,
    reversalJitterEnabled: true,
    silenceMoves: false,
    lowSpeed: 40,
    highSpeed: 80,
    accelerationIntervalSec: 1,
    direction: "right",
    smoothAcceleration: false,
  },
  {
    id: FINISH_DEFINITION_ID,
    name: "フィニッシュ",
    color: "#C87579",
    builtIn: true,
    speed: 90,
    pattern: "reversal",
    restDurationSec: 0,
    restFrequency: 0,
    restJitterEnabled: true,
    reversalFrequency: 5,
    reversalJitterEnabled: true,
    silenceMoves: false,
    lowSpeed: 40,
    highSpeed: 80,
    accelerationIntervalSec: 1,
    direction: "right",
    smoothAcceleration: false,
  },
] as const;

export function cloneBuiltInDefinitions(): BlockDefinition[] {
  return BUILTIN_BLOCK_DEFINITIONS.map((definition) => ({ ...definition }));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function integerInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

export function validateBlockDefinition(
  definition: unknown,
): string[] {
  const errors: string[] = [];
  if (!isRecord(definition)) return ["ブロック定義はオブジェクトである必要があります。"];

  if (typeof definition.id !== "string" || definition.id.trim().length === 0) {
    errors.push("ブロック定義IDは空でない文字列で指定してください。");
  }
  if (typeof definition.name !== "string" || definition.name.trim().length === 0) {
    errors.push("ブロック定義名は空でない文字列で指定してください。");
  }
  if (typeof definition.color !== "string" || !/^#[0-9A-Fa-f]{6}$/.test(definition.color)) {
    errors.push("ブロック定義の色は #RRGGBB 形式で指定してください。");
  }
  if (typeof definition.builtIn !== "boolean") {
    errors.push("builtIn は true または falseで指定してください。");
  }

  if (!integerInRange(definition.speed, 0, 100)) {
    errors.push("速度は 0–100 の整数で指定してください。");
  }
  if (definition.builtIn && definition.id === STOP_DEFINITION_ID &&
      definition.speed !== 0) {
    errors.push("停止定義の速度は 0 固定です。");
  }
  if (!definition.builtIn && definition.speed === 0) {
    errors.push("ユーザー定義は停止定義以外は速度 0 にできません。");
  }

  if (!["reversal", "stop_rotation", "acceleration", "constant"].includes(String(definition.pattern))) {
    errors.push("pattern は定義されたパターンのいずれかで指定してください。");
  }
  if (typeof definition.restDurationSec !== "number" ||
      !Number.isFinite(definition.restDurationSec) ||
      definition.restDurationSec < 0) {
    errors.push("休止時間は 0 秒以上で指定してください。");
  }
  if (!integerInRange(definition.restFrequency, 0, 100)) {
    errors.push("休止頻度は 0–100 の整数で指定してください。");
  }
  if (typeof definition.restJitterEnabled !== "boolean") {
    errors.push("休止ジッター設定は true または falseで指定してください。");
  }
  if (!integerInRange(definition.reversalFrequency, 0, 10)) {
    errors.push("反転頻度は 0–10 の整数で指定してください。");
  }
  if (typeof definition.reversalJitterEnabled !== "boolean") {
    errors.push("反転ジッター設定は true または falseで指定してください。");
  }
  if (typeof definition.silenceMoves !== "boolean") {
    errors.push("無音区間も動作は true または falseで指定してください。");
  }
  const lowSpeedMin = definition.id === STOP_DEFINITION_ID ? 0 : 1;
  const highSpeedMin = definition.id === STOP_DEFINITION_ID ? 0 : 1;
  if (!integerInRange(definition.lowSpeed, lowSpeedMin, 100)) {
    errors.push("加速の低速は 1–100 の整数で指定してください。");
  }
  if (!integerInRange(definition.highSpeed, highSpeedMin, 100)) {
    errors.push("加速の高速は 1–100 の整数で指定してください。");
  }
  if (typeof definition.lowSpeed === "number" && typeof definition.highSpeed === "number" &&
      definition.lowSpeed > definition.highSpeed) {
    errors.push("加速の低速が高速を上回っています。");
  }
  if (typeof definition.accelerationIntervalSec !== "number" ||
      !Number.isFinite(definition.accelerationIntervalSec) ||
      definition.accelerationIntervalSec <= 0) {
    errors.push("加速間隔は 0 より大きい値で指定してください。");
  }
  if (!["right", "left"].includes(String(definition.direction))) {
    errors.push("方向は right / left のいずれかで指定してください。");
  }
  if (typeof definition.smoothAcceleration !== "boolean") {
    errors.push("滑らかな加速設定は true または falseで指定してください。");
  }
  return errors;
}

export function validateBlockDefinitions(definitions: unknown): string[] {
  if (!Array.isArray(definitions)) return ["definitions は配列である必要があります。"];
  if (definitions.length > MAX_BLOCK_DEFINITIONS) {
    return [`ブロック定義は最大 ${MAX_BLOCK_DEFINITIONS} 件です。`];
  }
  const errors: string[] = [];
  const ids = new Set<string>();
  for (let i = 0; i < definitions.length; i += 1) {
    const definition = definitions[i];
    errors.push(...validateBlockDefinition(definition).map((error) => `definitions[${i}] ${error}`));
    if (isRecord(definition) && typeof definition.id === "string") {
      if (ids.has(definition.id)) errors.push(`重複したブロック定義IDです: ${definition.id}`);
      ids.add(definition.id);
    }
  }
  for (const builtIn of BUILTIN_BLOCK_DEFINITIONS) {
    if (!ids.has(builtIn.id)) errors.push(`組み込み定義がありません: ${builtIn.id}`);
  }
  return errors;
}

export function parseBlockSettingsFile(jsonText: string): { data: BlockSettingsFile | null; errors: string[] } {
  let value: unknown;
  try {
    value = JSON.parse(jsonText);
  } catch {
    return { data: null, errors: ["ブロック設定JSONの解析に失敗しました。"] };
  }
  if (!isRecord(value) || value.version !== 1) {
    return { data: null, errors: ["ブロック設定ファイルのバージョンが不正です。"] };
  }
  if (!Array.isArray(value.definitions)) {
    return { data: null, errors: ["definitions は配列である必要があります。"] };
  }
  const migrated: BlockDefinition[] = [];
  const errors: string[] = [];
  for (let i = 0; i < value.definitions.length; i += 1) {
    const item = migrateBlockDefinitionLegacy(value.definitions[i]);
    if (!item) {
      errors.push(`definitions[${i}] の形式が不正です。`);
    } else {
      migrated.push(item);
    }
  }
  const validationErrors = validateBlockDefinitions(migrated);
  errors.push(...validationErrors);
  if (errors.length > 0) return { data: null, errors };
  return {
    data: {
      version: 1,
      definitions: migrated,
    },
    errors: [],
  };
}

export function serializeBlockSettingsFile(definitions: readonly BlockDefinition[]): string {
  const data: BlockSettingsFile = {
    version: 1,
    definitions: definitions.map((definition) => ({ ...definition })),
  };
  return `${JSON.stringify(data, null, 2)}\n`;
}

export interface ForceDefinitionDeleteResult {
  definitions: BlockDefinition[];
  placementsChanged: boolean;
  replacements: number;
}

export function createUserDefinition(
  definitions: readonly BlockDefinition[],
  name = "新しい定義",
): BlockDefinition[] {
  if (definitions.length >= MAX_BLOCK_DEFINITIONS) return [...definitions];
  let suffix = 1;
  let id = `user-definition-${suffix}`;
  while (definitions.some((definition) => definition.id === id)) {
    suffix += 1;
    id = `user-definition-${suffix}`;
  }
  return [
    ...definitions,
    {
      id,
      name,
      color: "#A8A0C8",
      builtIn: false,
      speed: 50,
      pattern: "reversal",
      restDurationSec: 1,
      restFrequency: 0,
      restJitterEnabled: true,
      reversalFrequency: 4,
      reversalJitterEnabled: true,
      silenceMoves: false,
      lowSpeed: 40,
      highSpeed: 80,
      accelerationIntervalSec: 1,
      direction: "right",
      smoothAcceleration: false,
    },
  ];
}

export function duplicateBlockDefinition(
  definitions: readonly BlockDefinition[],
  definitionId: string,
): BlockDefinition[] {
  if (definitions.length >= MAX_BLOCK_DEFINITIONS) return [...definitions];
  const source = definitions.find((definition) => definition.id === definitionId);
  if (!source) return [...definitions];
  let suffix = 1;
  let id = `${source.id}-copy-${suffix}`;
  while (definitions.some((definition) => definition.id === id)) suffix += 1, id = `${source.id}-copy-${suffix}`;
  return [
    ...definitions,
    { ...source, id, name: `${source.name} のコピー`, builtIn: false },
  ];
}

export function updateBlockDefinition(
  definitions: readonly BlockDefinition[],
  definitionId: string,
  patch: Partial<Omit<BlockDefinition, "id" | "builtIn">>,
): BlockDefinition[] {
  return definitions.map((definition) =>
    definition.id === definitionId
      ? {
          ...definition,
          ...patch,
          id: definition.id,
          builtIn: definition.builtIn,
          speed: definition.id === STOP_DEFINITION_ID ? 0 : (patch.speed ?? definition.speed),
        }
      : definition,
  );
}

export function reorderBlockDefinitions(
  definitions: readonly BlockDefinition[],
  fromIndex: number,
  toIndex: number,
): BlockDefinition[] {
  if (fromIndex < 0 || toIndex < 0 ||
      fromIndex >= definitions.length || toIndex >= definitions.length ||
      fromIndex === toIndex) return [...definitions];
  const next = [...definitions];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function resetBuiltInDefinition(
  definitions: readonly BlockDefinition[],
  definitionId: string,
): BlockDefinition[] {
  const replacement = BUILTIN_BLOCK_DEFINITIONS.find(
    (definition) => definition.id === definitionId,
  );
  if (!replacement) return [...definitions];
  return definitions.map((definition) =>
    definition.id === definitionId
      ? { ...replacement }
      : definition,
  );
}

export function deleteBlockDefinition(
  definitions: readonly BlockDefinition[],
  definitionId: string,
): BlockDefinition[] {
  const target = definitions.find((definition) => definition.id === definitionId);
  if (!target || target.builtIn) return [...definitions];
  return definitions.filter((definition) => definition.id !== definitionId);
}

export interface ForceDeleteDefinitionResult {
  definitions: BlockDefinition[];
  placements: import("./types").Block[];
  replacements: number;
}

export function forceDeleteBlockDefinition(
  definitions: readonly BlockDefinition[],
  placements: readonly import("./types").Block[],
  definitionId: string,
): ForceDeleteDefinitionResult {
  const target = definitions.find((definition) => definition.id === definitionId);
  if (!target || target.builtIn) {
    return { definitions: [...definitions], placements: [...placements], replacements: 0 };
  }
  let replacements = 0;
  const nextPlacements = placements.map((placement) => {
    if (placement.definitionId !== definitionId) return placement;
    replacements += 1;
    return { ...placement, definitionId: STOP_DEFINITION_ID };
  });
  return {
    definitions: definitions.filter((definition) => definition.id !== definitionId),
    placements: nextPlacements,
    replacements,
  };
}

export function replaceMissingPlacementsWithStop(
  placements: readonly import("./types").Block[],
  validDefinitionIds: ReadonlySet<string>,
): import("./types").Block[] {
  return placements.map((placement) =>
    placement.definitionId && !validDefinitionIds.has(placement.definitionId)
      ? { ...placement, definitionId: STOP_DEFINITION_ID }
      : placement,
  );
}

export function getUsedDefinitions(
  placements: readonly import("./types").Block[],
  definitions: readonly BlockDefinition[],
): BlockDefinition[] {
  const usedIds = new Set(
    placements
      .map((placement) => placement.definitionId)
      .filter((id): id is string => typeof id === "string"),
  );
  return definitions
    .filter((definition) => usedIds.has(definition.id))
    .map((definition) => ({ ...definition }));
}

export function restIntervalSec(frequency: number): number {
  if (frequency <= 0) return 0;
  const clamped = Math.max(1, Math.min(100, frequency));
  const logMin = Math.log(120);
  const logMax = Math.log(3);
  return Math.exp(logMin + ((clamped - 1) / 99) * (logMax - logMin));
}

export function reversalIntervalSec(frequency: number): number {
  if (frequency <= 0) return 0;
  const clamped = Math.max(1, Math.min(10, frequency));
  const map: Record<number, number> = {
    1: 10,
    2: 7.5,
    3: 5.6,
    4: 4.5,
    5: 3.2,
    6: 2.5,
    7: 1.8,
    8: 1.35,
    9: 1,
    10: 0.75,
  };
  return map[clamped];
}

export function nearestReversalFrequency(intervalSec: number): number {
  const sample = [0, 10, 7.5, 5.6, 4.5, 3.2, 2.5, 1.8, 1.35, 1, 0.75];
  let nearest = 0;
  let distance = Number.POSITIVE_INFINITY;
  for (let frequency = 0; frequency <= 10; frequency += 1) {
    const candidate = sample[frequency];
    const nextDistance = Math.abs(candidate - intervalSec);
    if (nextDistance < distance) {
      distance = nextDistance;
      nearest = frequency;
    }
  }
  return nearest;
}

export function restCountToFrequency(count: number): number {
  if (count <= 0) return 0;
  if (count === 1) return 20;
  if (count === 2) return 35;
  if (count === 3) return 50;
  if (count === 4) return 65;
  return 80;
}

export function deriveScheduledRestCount(
  placementDurationSec: number,
  restFrequency: number,
  restDurationSec: number,
): number {
  if (restFrequency <= 0 || placementDurationSec < 6) return 0;
  const nominal = restIntervalSec(restFrequency);
  if (nominal <= 0) return 0;
  const byTime = Math.floor(
    (placementDurationSec * 0.3) / Math.max(0.1, restDurationSec),
  );
  const bySpacing = Math.max(
    0,
    Math.floor((placementDurationSec - 3) / Math.max(3, nominal)),
  );
  const nominalCount = Math.floor(placementDurationSec / nominal);
  return Math.min(nominalCount, byTime, bySpacing);
}

export function migrateBlockDefinitionLegacy(value: unknown): BlockDefinition | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const legacy = value as Record<string, unknown>;
  if (typeof legacy.id !== "string" || typeof legacy.name !== "string" ||
      typeof legacy.color !== "string" || typeof legacy.builtIn !== "boolean") {
    return null;
  }
  if (!["reversal", "stop_rotation", "acceleration", "constant"].includes(String(
    legacy.pattern === "long_rotation" || legacy.pattern === "fine_reversal"
      ? "reversal"
      : legacy.pattern,
  ))) return null;

  let pattern: BlockPattern;
  let reversalFrequency = 4;
  if (legacy.pattern === "long_rotation") {
    pattern = "reversal";
    reversalFrequency = 4;
  } else if (legacy.pattern === "fine_reversal") {
    pattern = "reversal";
    reversalFrequency = 9;
  } else if (legacy.pattern === "stop_rotation") {
    pattern = "stop_rotation";
    reversalFrequency = 9;
  } else if (legacy.pattern === "acceleration") {
    pattern = "acceleration";
    const interval = typeof legacy.accelerationIntervalSec === "number"
      ? legacy.accelerationIntervalSec : 1;
    const cycleCount = typeof legacy.accelerationCycleCount === "number"
      ? legacy.accelerationCycleCount : 4;
    reversalFrequency = nearestReversalFrequency(interval * cycleCount * 2);
  } else if (legacy.pattern === "constant") {
    pattern = "constant";
  } else if (legacy.pattern === "reversal") {
    pattern = "reversal";
  } else {
    return null;
  }

  if (typeof legacy.fixedReversalIntervalSec === "number") {
    reversalFrequency = nearestReversalFrequency(legacy.fixedReversalIntervalSec);
  }
  if (typeof legacy.reversalFrequency === "number") {
    reversalFrequency = legacy.reversalFrequency;
  }

  const restFrequency =
    typeof legacy.restFrequency === "number"
      ? legacy.restFrequency
      : restCountToFrequency(
          typeof legacy.restCount === "number" ? legacy.restCount : 0,
        );
  const migrated: BlockDefinition = {
    id: legacy.id,
    name: legacy.name,
    color: legacy.color,
    builtIn: legacy.builtIn,
    speed: typeof legacy.speed === "number" ? legacy.speed : 50,
    pattern,
    restDurationSec:
      typeof legacy.restDurationSec === "number" ? legacy.restDurationSec : 0,
    restFrequency,
    restJitterEnabled:
      typeof legacy.restJitterEnabled === "boolean"
        ? legacy.restJitterEnabled
        : true,
    reversalFrequency,
    reversalJitterEnabled:
      typeof legacy.reversalJitterEnabled === "boolean"
        ? legacy.reversalJitterEnabled
        : true,
    silenceMoves:
      typeof legacy.silenceMoves === "boolean" ? legacy.silenceMoves : false,
    lowSpeed:
      typeof legacy.lowSpeed === "number" ? legacy.lowSpeed : 40,
    highSpeed:
      typeof legacy.highSpeed === "number" ? legacy.highSpeed : 80,
    accelerationIntervalSec:
      typeof legacy.accelerationIntervalSec === "number"
        ? legacy.accelerationIntervalSec
        : 1,
    direction:
      legacy.direction === "left" ? "left" : "right",
    smoothAcceleration:
      typeof legacy.smoothAcceleration === "boolean"
        ? legacy.smoothAcceleration
        : false,
  };
  return validateBlockDefinition(migrated).length === 0 ? migrated : null;
}

export interface RandomPlacementOptions {
  durationSec: number;
  minPlacementLengthSec?: number;
  maxPlacementLengthSec?: number;
  selectedDefinitionIds: readonly string[];
  definitions?: readonly BlockDefinition[];
  allowDuplicates?: boolean;
  randomSeed?: number;
}

export function canUseRandomPlacement(
  selectedDefinitionIds: readonly string[],
): boolean {
  return new Set(selectedDefinitionIds).size >= 2;
}

export function correctRandomPlacementRange(
  minLengthSec: number,
  maxLengthSec: number,
  edited: "minimum" | "maximum",
): { minLengthSec: number; maxLengthSec: number } {
  let min = Number.isInteger(minLengthSec) ? Math.max(1, minLengthSec) : 10;
  let max = Number.isInteger(maxLengthSec) ? Math.max(1, maxLengthSec) : 20;
  if (edited === "minimum" && min > max) max = min;
  if (edited === "maximum" && max < min) min = max;
  return { minLengthSec: min, maxLengthSec: max };
}

export function createRandomPlacements(
  options: RandomPlacementOptions,
): import("./types").Block[] {
  const durationSec = Number.isFinite(options.durationSec)
    ? Math.max(0, options.durationSec)
    : 0;
  const rawMin = options.minPlacementLengthSec ?? 10;
  const rawMax = options.maxPlacementLengthSec ?? 20;
  const minPlacementLengthSec =
    Number.isFinite(rawMin) ? Math.max(1, Math.round(rawMin)) : 10;
  const maxPlacementLengthSec =
    Number.isFinite(rawMax) ? Math.max(minPlacementLengthSec, Math.round(rawMax)) : minPlacementLengthSec;
  const normalizedMin = Math.min(minPlacementLengthSec, maxPlacementLengthSec);
  const normalizedMax = Math.max(minPlacementLengthSec, maxPlacementLengthSec);
  const uniqueIds = Array.from(new Set(options.selectedDefinitionIds));
  if (durationSec <= 0 || uniqueIds.length < 2) return [];

  let seed = options.randomSeed;
  if (!Number.isFinite(seed)) {
    seed = typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function"
      ? crypto.getRandomValues(new Uint32Array(1))[0]
      : ((Date.now() ^ Math.trunc(performance.now() * 1000)) >>> 0);
  }
  let state = (Math.trunc(seed ?? 1) >>> 0) || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };

  const definitionsById = new Map<string, BlockDefinition>();
  for (const id of uniqueIds) {
    definitionsById.set(id, {
      id,
      name: id,
      color: "#000000",
      builtIn: false,
      speed: 50,
      pattern: "constant",
      restDurationSec: 0,
      restFrequency: 0,
      restJitterEnabled: true,
      reversalFrequency: 0,
      reversalJitterEnabled: true,
      silenceMoves: false,
      lowSpeed: 40,
      highSpeed: 80,
      accelerationIntervalSec: 1,
      direction: "right",
      smoothAcceleration: false,
    });
  }

  const selectedDefinitions = uniqueIds
    .map((id) => options.definitions?.find((definition) => definition.id === id)
      ?? definitionsById.get(id))
    .filter((definition): definition is BlockDefinition => Boolean(definition));
  if (selectedDefinitions.length < 2) return [];

  const blocks: import("./types").Block[] = [];
  let start = 0;
  let previousId: string | null = null;
  let index = 1;
  while (start < durationSec - 1e-6) {
    const placementLengthSec =
      normalizedMin === normalizedMax
        ? normalizedMin
        : normalizedMin + Math.floor(next() * (normalizedMax - normalizedMin + 1));
    const end = Math.min(durationSec, start + placementLengthSec);
    let candidates = options.allowDuplicates
      ? selectedDefinitions
      : selectedDefinitions.filter((definition) => definition.id !== previousId);
    if (candidates.length === 0) candidates = selectedDefinitions;
    const chosen = candidates[Math.floor(next() * candidates.length)];
    blocks.push({
      id: `random-block-${index}`,
      definitionId: chosen.id,
      startSec: Math.round(start * 1000) / 1000,
      endSec: Math.round(end * 1000) / 1000,
      source: "manual",
      confidence: null,
      note: "",
    });
    previousId = chosen.id;
    start = end;
    index += 1;
  }
  return blocks;
}
