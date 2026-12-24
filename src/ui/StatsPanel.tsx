import type { MotionStats } from "../csv/stats";
import type { BlockDefinition } from "../blocks/definitions";
import type { CsvValidationResult } from "../csv/validateCsv";
import { formatPercent, formatTime } from "./format";

interface StatsPanelProps {
  stats: MotionStats;
  validation: CsvValidationResult;
  definitions: readonly BlockDefinition[];
}

export function StatsPanel({ stats, validation, definitions }: StatsPanelProps) {
  return (
    <section className="panel-card" aria-label="生成モーション統計">
      <div className="stats-header">
        <h2>統計・検証結果</h2>
        <span
          className={`validation-badge ${
            validation.valid
              ? "validation-badge--valid"
              : "validation-badge--invalid"
          }`}
        >
          {validation.valid
            ? "CSV検証 OK"
            : `CSV検証エラー (${validation.errors.length})`}
        </span>
      </div>

      {!validation.valid && (
        <ul className="settings-warnings" role="alert">
          {validation.errors.slice(0, 5).map((err, i) => (
            <li key={`${err.code}-${i}`}>{err.message}</li>
          ))}
        </ul>
      )}

      <dl className="summary-grid">
        <div>
          <dt>音声時間</dt>
          <dd>{formatTime(stats.audioDurationSec)}</dd>
        </div>
        <div>
          <dt>稼働率 / 停止率</dt>
          <dd>
            {formatPercent(stats.activeRatio)} / {formatPercent(stats.restRatio)}
          </dd>
        </div>
        <div>
          <dt>速度 (平均 / 中央値 / 最大)</dt>
          <dd>
            {stats.meanSpeed.toFixed(1)} / {stats.medianSpeed.toFixed(1)} /{" "}
            {stats.maxSpeed}
          </dd>
        </div>
        <div>
          <dt>方向反転回数</dt>
          <dd>{stats.directionFlipCount} 回</dd>
        </div>
        <div>
          <dt>方向維持 (中央値 / 最小)</dt>
          <dd>
            {stats.medianDirectionHoldSec.toFixed(1)}s /{" "}
            {stats.minDirectionHoldSec.toFixed(1)}s
          </dd>
        </div>
        <div>
          <dt>最長連続稼働</dt>
          <dd>{stats.longestContinuousActiveRunSec.toFixed(1)}s</dd>
        </div>
        <div>
          <dt>休憩回数 (内部)</dt>
          <dd>{stats.restCount} 回</dd>
        </div>
        <div>
          <dt>CSV 行数</dt>
          <dd>{stats.csvRowCount.toLocaleString()} 行</dd>
        </div>
      </dl>

      <h3 className="stats-subheading">ブロック内訳</h3>
      <dl className="summary-grid">
        {definitions.map((definition) => (
          <div key={definition.id}>
            <dt>{definition.name}</dt>
            <dd>
              {formatTime(stats.blockStats[definition.id]?.durationSec ?? 0)} (
              {formatPercent(stats.blockStats[definition.id]?.ratio ?? 0)})
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
