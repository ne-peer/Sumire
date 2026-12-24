import { useEffect, useRef, useState } from "react";
import { rerollSeed } from "../motion/seededRandom";
import {
  validateGeneratorSettings,
  type AnalysisSource,
  type GeneratorSettings,
} from "../project/types";

interface SettingsPanelProps {
  settings: GeneratorSettings;
  onChange: (next: GeneratorSettings) => void;
}

export function SettingsPanel({ settings, onChange }: SettingsPanelProps) {
  const [thresholdDraft, setThresholdDraft] = useState(
    settings.silenceThresholdDb === null ? "" : String(settings.silenceThresholdDb),
  );
  const [seedDraft, setSeedDraft] = useState(String(settings.motionSeed));
  const [suffixDraft, setSuffixDraft] = useState(settings.outputSuffix);
  const thresholdEditing = useRef(false);
  const seedEditing = useRef(false);

  useEffect(() => {
    if (!thresholdEditing.current) {
      setThresholdDraft(settings.silenceThresholdDb === null ? "" : String(settings.silenceThresholdDb));
    }
    if (!seedEditing.current) setSeedDraft(String(settings.motionSeed));
  }, [settings.silenceThresholdDb, settings.motionSeed]);

  useEffect(() => setSuffixDraft(settings.outputSuffix), [settings.outputSuffix]);

  const warnings = validateGeneratorSettings(settings);

  return (
    <section className="panel-card" aria-label="閾値・生成設定">
      <h2>設定（テキスト / 数値入力）</h2>
      {warnings.length > 0 && (
        <ul className="settings-warnings" role="alert">
          {warnings.map((warning) => <li key={warning}>{warning}</li>)}
        </ul>
      )}
      <div className="settings-grid">
        <label className="setting-field">
          <span>解析ソース</span>
          <select
            value={settings.analysisSource}
            onChange={(event) =>
              onChange({ ...settings, analysisSource: event.target.value as AnalysisSource })
            }
          >
            <option value="combined">合成値（左右両方）</option>
            <option value="left">左のみ</option>
            <option value="right">右のみ</option>
          </select>
          <small>自動生成の解析に使用。波形表示と再生には影響しません</small>
        </label>

        <label className="setting-field">
          <span>無音閾値 (dB・空欄=自動)</span>
          <input
            type="number"
            step="1"
            placeholder="自動"
            value={thresholdDraft}
            onChange={(event) => {
              thresholdEditing.current = true;
              setThresholdDraft(event.target.value);
              const raw = event.target.value.trim();
              if (raw === "") {
                onChange({ ...settings, silenceThresholdDb: null });
              } else {
                const parsed = Number(raw);
                if (Number.isFinite(parsed)) onChange({ ...settings, silenceThresholdDb: parsed });
              }
            }}
            onBlur={() => { thresholdEditing.current = false; }}
          />
          <small>空欄時はトラック内のノイズフロアから自動推定</small>
        </label>

        <label className="setting-field">
          <span>モーションシード</span>
          <div className="seed-control">
            <input
              type="number"
              step="1"
              min="0"
              max="4294967295"
              value={seedDraft}
              onChange={(event) => {
                seedEditing.current = true;
                setSeedDraft(event.target.value);
                const parsed = Number(event.target.value);
                if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 4294967295) {
                  onChange({ ...settings, motionSeed: parsed });
                }
              }}
              onBlur={() => { seedEditing.current = false; }}
            />
            <button
              type="button"
              className="secondary-button"
              onClick={() => onChange({ ...settings, motionSeed: rerollSeed(settings.motionSeed) })}
            >
              再抽選
            </button>
          </div>
          <small>同じシードと定義・配置・解析で同じ動作を再現</small>
        </label>

        <label className="setting-field">
          <span>CSVファイル名サフィックス</span>
          <input
            type="text"
            value={suffixDraft}
            onChange={(event) => {
              setSuffixDraft(event.target.value);
              onChange({ ...settings, outputSuffix: event.target.value });
            }}
          />
          <small>例: _UFO</small>
        </label>
      </div>
    </section>
  );
}
