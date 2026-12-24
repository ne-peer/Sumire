import type { AudioAnalysisResult } from "../audio/types";
import { validateBlocks } from "../blocks/editBlocks";
import type { Block } from "../blocks/types";
import { generateMotion } from "../motion/renderMotion";
import type { GeneratorSettings } from "../project/types";
import type { BlockDefinition } from "../blocks/definitions";
import { validateGeneratorSettings } from "../project/types";
import { serializeCsv } from "./serializeCsv";
import { validateCsvText } from "./validateCsv";

export interface PrepareCsvExportResult {
  csvText: string | null;
  errors: string[];
}

export function prepareCsvExport(params: {
  analysis: AudioAnalysisResult;
  blocks: readonly Block[];
  settings: GeneratorSettings;
  definitions?: readonly BlockDefinition[];
}): PrepareCsvExportResult {
  const { analysis, blocks, settings } = params;
  const blockErrors = validateBlocks([...blocks], analysis.durationSec);
  const settingsErrors = validateGeneratorSettings(settings);
  if (blockErrors.length > 0 || settingsErrors.length > 0) {
    return {
      csvText: null,
      errors: ["CSVを出力できません。", ...blockErrors, ...settingsErrors],
    };
  }

  const regenerated = generateMotion({
    frames: analysis.frames,
    blocks,
    settings,
    durationSec: analysis.durationSec,
    definitions: params.definitions,
  });
  if (!regenerated.validation.valid) {
    return {
      csvText: null,
      errors: [
        "生成モーションの検証に失敗しました。",
        ...regenerated.validation.errors.map((issue) => issue.message),
      ],
    };
  }

  const csvText = serializeCsv(regenerated.events, {
    endTime100ms: Math.round(analysis.durationSec * 10),
  });
  const textValidation = validateCsvText(csvText, {
    durationSec: analysis.durationSec,
    minDirectionHoldSec: 1,
  });
  if (!textValidation.valid) {
    return {
      csvText: null,
      errors: [
        "シリアライズ後のCSV検証に失敗しました。",
        ...textValidation.errors.map((issue) => issue.message),
      ],
    };
  }

  return { csvText, errors: [] };
}
