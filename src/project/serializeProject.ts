import { validateBlocks } from "../blocks/editBlocks";
import type { Block } from "../blocks/types";
import {
  replaceMissingPlacementsWithStop,
  migrateBlockDefinitionLegacy,
  validateBlockDefinitions,
  type BlockDefinition,
} from "../blocks/definitions";
import {
  PROJECT_VERSION,
  normalizeGeneratorSettings,
  validateGeneratorSettings,
  type ProjectData,
} from "./types";

export interface ParseProjectResult {
  project: ProjectData | null;
  errors: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function serializeProject(project: ProjectData): string {
  return `${JSON.stringify(project, null, 2)}\n`;
}

export function parseProjectJson(jsonText: string): ParseProjectResult {
  let value: unknown;
  try {
    value = JSON.parse(jsonText);
  } catch {
    return { project: null, errors: ["プロジェクトJSONの解析に失敗しました。ファイル形式を確認してください。"] };
  }

  if (!isRecord(value)) {
    return { project: null, errors: ["プロジェクトJSONのルートはオブジェクトである必要があります。"] };
  }
  if (value.version !== PROJECT_VERSION) {
    return {
      project: null,
      errors: [`サポートされていないプロジェクトバージョンです: ${String(value.version)}。`],
    };
  }

  const audio = value.audio;
  if (!isRecord(audio) ||
      typeof audio.fileName !== "string" ||
      !isFiniteNumber(audio.durationSec) ||
      audio.durationSec <= 0) {
    return {
      project: null,
      errors: ["audio.fileName と正の audio.durationSec が必要です。"],
    };
  }

  if (!Array.isArray(value.blocks)) {
    return { project: null, errors: ["blocks は配列である必要があります。"] };
  }

  const blocks: Block[] = [];
  for (let i = 0; i < value.blocks.length; i += 1) {
    const b = value.blocks[i];
    if (!isRecord(b)) {
      return { project: null, errors: [`blocks[${i}] はオブジェクトである必要があります。`] };
    }
    if (typeof b.id !== "string" ||
        typeof b.note !== "string" ||
        (b.confidence !== null && !isFiniteNumber(b.confidence)) ||
        typeof b.definitionId !== "string" ||
        !["default", "manual", "context-assist"].includes(String(b.source)) ||
        !isFiniteNumber(b.startSec) ||
        !isFiniteNumber(b.endSec)) {
      return { project: null, errors: [`blocks[${i}] の形式が不正です。`] };
    }
    blocks.push({
      id: b.id,
      definitionId: typeof b.definitionId === "string" ? b.definitionId : "",
      startSec: b.startSec,
      endSec: b.endSec,
      source: b.source as Block["source"],
      confidence: b.confidence as number | null,
      note: b.note,
    });
  }

  if (!Array.isArray(value.definitions)) {
    return { project: null, errors: ["definitions は配列である必要があります。"] };
  }
  const migratedDefinitions: BlockDefinition[] = [];
  const migrationErrors: string[] = [];
  for (let i = 0; i < value.definitions.length; i += 1) {
    const migrated = migrateBlockDefinitionLegacy(value.definitions[i]);
    if (!migrated) migrationErrors.push(`definitions[${i}] の形式が不正です。`);
    else migratedDefinitions.push(migrated);
  }
  const definitionErrors = migrationErrors.length > 0
    ? migrationErrors
    : validateBlockDefinitions(migratedDefinitions);
  if (definitionErrors.length > 0) {
    return { project: null, errors: ["definitions が不正です。", ...definitionErrors] };
  }
  const definitions = migratedDefinitions;
  const definitionIds = new Set(definitions.map((definition) => definition.id));
  const missingIds = new Set(
    blocks
      .map((block) => block.definitionId)
      .filter((id): id is string => typeof id === "string" && !definitionIds.has(id)),
  );
  const normalizedBlocks =
    missingIds.size > 0
      ? replaceMissingPlacementsWithStop(blocks, definitionIds)
      : blocks;

  if (!isRecord(value.settings)) {
    return { project: null, errors: ["settings はオブジェクトである必要があります。"] };
  }

  const settings = normalizeGeneratorSettings(value.settings);
  if (!settings) {
    const settingsErrors = validateGeneratorSettings(value.settings);
    return {
      project: null,
      errors: ["settings が不正です。", ...settingsErrors],
    };
  }

  const blockErrors = validateBlocks(normalizedBlocks, audio.durationSec);
  if (blockErrors.length > 0) {
    return { project: null, errors: ["blocks が不正です。", ...blockErrors] };
  }

  return {
    project: {
      version: PROJECT_VERSION,
      audio: {
        fileName: audio.fileName,
        durationSec: audio.durationSec,
      },
      blocks: normalizedBlocks,
      definitions,
      settings,
    },
    errors: [],
  };
}
