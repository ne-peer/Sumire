import {
  validateGeneratorSettings,
  type AnalysisSource,
  type GeneratorSettings,
} from "../project/types";
import { rerollSeed } from "../motion/seededRandom";
import { useEffect, useRef, useState } from "react";

interface SettingsPanelProps {
  settings: GeneratorSettings;
  onChange: (next: GeneratorSettings) => void;
}

export function SettingsPanel({ settings, onChange }: SettingsPanelProps) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const editingKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setDrafts((prev) => {
      const next = { ...prev };
      const sync = (key: string, value: string) => {
        if (!editingKeysRef.current.has(key)) next[key] = value;
      };
      sync("silenceThresholdDb",
        settings.silenceThresholdDb === null ? "" : String(settings.silenceThresholdDb));
      sync("silenceStopDurationSec", String(settings.silenceStopDurationSec));
      sync("gapHangoverSec", String(settings.gapHangoverSec));
      sync("minDirectionHoldSec", String(settings.minDirectionHoldSec));
      sync("targetDirectionHoldSec", String(settings.targetDirectionHoldSec));
      sync("rampIntervalSec", String(settings.rampIntervalSec));
      sync("rampAmplitude", String(settings.rampAmplitude));
      sync("stimulationLoadThreshold", String(settings.stimulationLoadThreshold));
      sync("forcedRestDurationSec", String(settings.forcedRestDurationSec));
      sync("absoluteSpeedMin", String(settings.absoluteSpeedMin));
      sync("absoluteSpeedMax", String(settings.absoluteSpeedMax));
      sync("normalSpeedMin", String(settings.normalSpeedMin));
      sync("normalSpeedMax", String(settings.normalSpeedMax));
      sync("motionSeed", String(settings.motionSeed));
      return next;
    });
  }, [settings]);

  const updateNumber = (
    key: keyof GeneratorSettings,
    raw: string,
  ) => {
    editingKeysRef.current.add(String(key));
    setDrafts((prev) => ({ ...prev, [key]: raw }));
    if (raw.trim() === "") return;
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) onChange({ ...settings, [key]: parsed });
  };

  const finishEditing = (key: keyof GeneratorSettings) => {
    editingKeysRef.current.delete(String(key));
    setDrafts((prev) => ({
      ...prev,
      [key]: key === "silenceThresholdDb"
        ? settings.silenceThresholdDb === null
          ? ""
          : String(settings.silenceThresholdDb)
        : String(settings[key]),
    }));
  };

  const validationWarnings = validateGeneratorSettings(settings);

  return (
    <section className="panel-card" aria-label="閾値・生成設定">
      <h2>設定（テキスト / 数値入力）</h2>

      {validationWarnings.length > 0 && (
        <ul className="settings-warnings" role="alert">
          {validationWarnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}

      <div className="settings-grid">
        <label className="setting-field">
          <span>解析ソース</span>
          <select
            value={settings.analysisSource}
            onChange={(e) =>
              onChange({
                ...settings,
                analysisSource: e.target.value as AnalysisSource,
              })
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
            value={drafts.silenceThresholdDb ?? ""}
            onChange={(e) => {
              const raw = e.target.value.trim();
              editingKeysRef.current.add("silenceThresholdDb");
              setDrafts((prev) => ({
                ...prev,
                silenceThresholdDb: e.target.value,
              }));
              if (raw === "") {
                onChange({ ...settings, silenceThresholdDb: null });
                return;
              }
              const parsed = Number(raw);
              if (Number.isFinite(parsed)) {
                onChange({ ...settings, silenceThresholdDb: parsed });
              }
            }}
            onBlur={() => finishEditing("silenceThresholdDb")}
          />
          <small>空欄時はトラック内のノイズフロアから自動推定</small>
        </label>

        <label className="setting-field">
          <span>無音停止時間 (秒)</span>
          <input
            type="number"
            step="0.1"
            min="0"
            value={drafts.silenceStopDurationSec ?? String(settings.silenceStopDurationSec)}
            onChange={(e) =>
              updateNumber("silenceStopDurationSec", e.target.value)
            }
            onBlur={() => finishEditing("silenceStopDurationSec")}
          />
          <small>これ未満の短い間は低速で橋渡し</small>
        </label>

        <label className="setting-field">
          <span>隙間ブリッジ / ハングオーバー (秒)</span>
          <input
            type="number"
            step="0.1"
            min="0"
            value={drafts.gapHangoverSec ?? String(settings.gapHangoverSec)}
            onChange={(e) =>
              updateNumber("gapHangoverSec", e.target.value)
            }
            onBlur={() => finishEditing("gapHangoverSec")}
          />
          <small>細かなON/OFF切り替えを防ぐ</small>
        </label>

        <label className="setting-field">
          <span>最小方向維持時間 (秒)</span>
          <input
            type="number"
            step="0.1"
            min="1.0"
            value={drafts.minDirectionHoldSec ?? String(settings.minDirectionHoldSec)}
            onChange={(e) =>
              updateNumber("minDirectionHoldSec", e.target.value)
            }
            onBlur={() => finishEditing("minDirectionHoldSec")}
          />
          <small>下限 1.0 秒（短い反転を防止）</small>
        </label>

        <label className="setting-field">
          <span>目標方向維持時間 (秒)</span>
          <input
            type="number"
            step="0.5"
            min="1.0"
            value={drafts.targetDirectionHoldSec ?? String(settings.targetDirectionHoldSec)}
            onChange={(e) =>
              updateNumber("targetDirectionHoldSec", e.target.value)
            }
            onBlur={() => finishEditing("targetDirectionHoldSec")}
          />
          <small>低速ほど長く、フィニッシュは適度に維持</small>
        </label>

        <label className="setting-field">
          <span>速度ランプ間隔 (秒)</span>
          <input
            type="number"
            step="0.1"
            min="0.1"
            value={drafts.rampIntervalSec ?? String(settings.rampIntervalSec)}
            onChange={(e) =>
              updateNumber("rampIntervalSec", e.target.value)
            }
            onBlur={() => finishEditing("rampIntervalSec")}
          />
          <small>初期ガイド: 0.4 秒</small>
        </label>

        <label className="setting-field">
          <span>速度ランプ幅</span>
          <input
            type="number"
            step="1"
            min="0"
            max="20"
            value={drafts.rampAmplitude ?? String(settings.rampAmplitude)}
            onChange={(e) => updateNumber("rampAmplitude", e.target.value)}
            onBlur={() => finishEditing("rampAmplitude")}
          />
          <small>目標速度 ± 変動幅</small>
        </label>

        <label className="setting-field">
          <span>刺激負荷しきい値</span>
          <input
            type="number"
            step="5"
            min="10"
            value={drafts.stimulationLoadThreshold ?? String(settings.stimulationLoadThreshold)}
            onChange={(e) =>
              updateNumber("stimulationLoadThreshold", e.target.value)
            }
            onBlur={() => finishEditing("stimulationLoadThreshold")}
          />
          <small>小さいほど休憩が多くなる</small>
        </label>

        <label className="setting-field">
          <span>強制休憩時間 (秒)</span>
          <input
            type="number"
            step="0.5"
            min="0.5"
            value={drafts.forcedRestDurationSec ?? String(settings.forcedRestDurationSec)}
            onChange={(e) =>
              updateNumber("forcedRestDurationSec", e.target.value)
            }
            onBlur={() => finishEditing("forcedRestDurationSec")}
          />
          <small>負荷上限到達時の休憩時間</small>
        </label>

        <label className="setting-field">
          <span>絶対最小速度</span>
          <input
            type="number"
            step="1"
            min="20"
            max="90"
            value={drafts.absoluteSpeedMin ?? String(settings.absoluteSpeedMin)}
            onChange={(e) =>
              updateNumber("absoluteSpeedMin", e.target.value)
            }
            onBlur={() => finishEditing("absoluteSpeedMin")}
          />
          <small>生成下限 (20–90)</small>
        </label>

        <label className="setting-field">
          <span>絶対最大速度</span>
          <input
            type="number"
            step="1"
            min="20"
            max="90"
            value={drafts.absoluteSpeedMax ?? String(settings.absoluteSpeedMax)}
            onChange={(e) =>
              updateNumber("absoluteSpeedMax", e.target.value)
            }
            onBlur={() => finishEditing("absoluteSpeedMax")}
          />
          <small>生成上限 (20–90)</small>
        </label>

        <label className="setting-field">
          <span>通常最小速度</span>
          <input
            type="number"
            step="1"
            min="20"
            max="90"
            value={drafts.normalSpeedMin ?? String(settings.normalSpeedMin)}
            onChange={(e) => updateNumber("normalSpeedMin", e.target.value)}
            onBlur={() => finishEditing("normalSpeedMin")}
          />
          <small>通常レンジ下限 (初期: 30)</small>
        </label>

        <label className="setting-field">
          <span>通常最大速度</span>
          <input
            type="number"
            step="1"
            min="20"
            max="90"
            value={drafts.normalSpeedMax ?? String(settings.normalSpeedMax)}
            onChange={(e) => updateNumber("normalSpeedMax", e.target.value)}
            onBlur={() => finishEditing("normalSpeedMax")}
          />
          <small>通常レンジ上限 (初期: 80)</small>
        </label>

        <label className="setting-field">
          <span>モーションシード</span>
          <div className="seed-control">
            <input
              type="number"
              step="1"
              min="0"
              max="4294967295"
              value={drafts.motionSeed ?? String(settings.motionSeed)}
              onChange={(e) => updateNumber("motionSeed", e.target.value)}
              onBlur={() => finishEditing("motionSeed")}
            />
            <button
              type="button"
              className="secondary-button"
              onClick={() =>
                onChange({
                  ...settings,
                  motionSeed: rerollSeed(settings.motionSeed),
                })
              }
            >
              再抽選
            </button>
          </div>
          <small>同じシードと設定で同じモーションを再生成</small>
        </label>

        <label className="setting-field">
          <span>出力CSVサフィックス</span>
          <input
            type="text"
            value={settings.outputSuffix}
            onChange={(e) =>
              onChange({ ...settings, outputSuffix: e.target.value })
            }
          />
          <small>CSV出力時に使用（初期: _UFO）</small>
        </label>
      </div>
    </section>
  );
}
