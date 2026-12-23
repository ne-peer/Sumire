import {
  validateGeneratorSettings,
  type GeneratorSettings,
  type MainChannelMode,
} from "../project/types";

interface SettingsPanelProps {
  settings: GeneratorSettings;
  onChange: (next: GeneratorSettings) => void;
}

export function SettingsPanel({ settings, onChange }: SettingsPanelProps) {
  const updateNumber = (
    key: keyof GeneratorSettings,
    raw: string,
    fallback: number,
  ) => {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      onChange({ ...settings, [key]: fallback });
      return;
    }
    onChange({ ...settings, [key]: parsed });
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
          <span>主チャンネル</span>
          <select
            value={settings.mainChannel}
            onChange={(e) =>
              onChange({
                ...settings,
                mainChannel: e.target.value as MainChannelMode,
              })
            }
          >
            <option value="auto">auto（自動選択）</option>
            <option value="left">left（左）</option>
            <option value="right">right（右）</option>
          </select>
          <small>ステレオで左右別セリフ時に固定する主ch</small>
        </label>

        <label className="setting-field">
          <span>無音閾値 (dB・空欄=自動)</span>
          <input
            type="number"
            step="1"
            placeholder="自動"
            value={settings.silenceThresholdDb ?? ""}
            onChange={(e) => {
              const raw = e.target.value.trim();
              if (raw === "") {
                onChange({ ...settings, silenceThresholdDb: null });
                return;
              }
              const parsed = Number(raw);
              if (Number.isFinite(parsed)) {
                onChange({ ...settings, silenceThresholdDb: parsed });
              }
            }}
          />
          <small>空欄時はトラック内のノイズフロアから自動推定</small>
        </label>

        <label className="setting-field">
          <span>無音停止時間 (秒)</span>
          <input
            type="number"
            step="0.1"
            min="0"
            value={settings.silenceStopDurationSec}
            onChange={(e) =>
              updateNumber("silenceStopDurationSec", e.target.value, 1.0)
            }
          />
          <small>これ未満の短い間は低速で橋渡し</small>
        </label>

        <label className="setting-field">
          <span>隙間ブリッジ / ハングオーバー (秒)</span>
          <input
            type="number"
            step="0.1"
            min="0"
            value={settings.gapHangoverSec}
            onChange={(e) =>
              updateNumber("gapHangoverSec", e.target.value, 1.0)
            }
          />
          <small>細かなON/OFF切り替えを防ぐ</small>
        </label>

        <label className="setting-field">
          <span>最小方向維持時間 (秒)</span>
          <input
            type="number"
            step="0.1"
            min="1.0"
            value={settings.minDirectionHoldSec}
            onChange={(e) =>
              updateNumber("minDirectionHoldSec", e.target.value, 1.0)
            }
          />
          <small>下限 1.0 秒（短い反転を防止）</small>
        </label>

        <label className="setting-field">
          <span>目標方向維持時間 (秒)</span>
          <input
            type="number"
            step="0.5"
            min="1.0"
            value={settings.targetDirectionHoldSec}
            onChange={(e) =>
              updateNumber("targetDirectionHoldSec", e.target.value, 4.0)
            }
          />
          <small>低速ほど長く、フィニッシュは適度に維持</small>
        </label>

        <label className="setting-field">
          <span>速度ランプ間隔 (秒)</span>
          <input
            type="number"
            step="0.1"
            min="0.1"
            value={settings.rampIntervalSec}
            onChange={(e) =>
              updateNumber("rampIntervalSec", e.target.value, 0.4)
            }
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
            value={settings.rampAmplitude}
            onChange={(e) => updateNumber("rampAmplitude", e.target.value, 5)}
          />
          <small>目標速度 ± 変動幅</small>
        </label>

        <label className="setting-field">
          <span>刺激負荷しきい値</span>
          <input
            type="number"
            step="5"
            min="10"
            value={settings.stimulationLoadThreshold}
            onChange={(e) =>
              updateNumber("stimulationLoadThreshold", e.target.value, 100)
            }
          />
          <small>小さいほど休憩が多くなる</small>
        </label>

        <label className="setting-field">
          <span>強制休憩時間 (秒)</span>
          <input
            type="number"
            step="0.5"
            min="0.5"
            value={settings.forcedRestDurationSec}
            onChange={(e) =>
              updateNumber("forcedRestDurationSec", e.target.value, 2.0)
            }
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
            value={settings.absoluteSpeedMin}
            onChange={(e) =>
              updateNumber("absoluteSpeedMin", e.target.value, 20)
            }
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
            value={settings.absoluteSpeedMax}
            onChange={(e) =>
              updateNumber("absoluteSpeedMax", e.target.value, 90)
            }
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
            value={settings.normalSpeedMin}
            onChange={(e) => updateNumber("normalSpeedMin", e.target.value, 30)}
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
            value={settings.normalSpeedMax}
            onChange={(e) => updateNumber("normalSpeedMax", e.target.value, 80)}
          />
          <small>通常レンジ上限 (初期: 80)</small>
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
          <small>Stage 6 出力時に使用（初期: _UFO）</small>
        </label>
      </div>
    </section>
  );
}
