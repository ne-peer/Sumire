import { APP_NAME, APP_STAGE } from "../appInfo";

export function App() {
  return (
    <div className="app-shell">
      <header className="app-header">
        <h1 className="app-title">{APP_NAME}</h1>
        <p className="app-subtitle">
          ローカル音声ファイルから UFOTW 用 UFOSA 互換 CSV を生成するツール
        </p>
      </header>

      <main>
        <section className="placeholder-card" aria-label="初期画面">
          <h2>{APP_STAGE}</h2>
          <p>
            現在はプロジェクトの土台のみ構築された状態です。音声ファイルはこのPC上でローカル処理され、外部へ送信されません。
          </p>
          <p>
            音声読み込み・解析、ブロック編集、モーション生成、CSV出力は後続のステージで実装します。
          </p>
          <div className="stage-note">
            次のステージ: Stage 2 — Core domain logic（ブロック・CSV・統計の非UIロジック）
          </div>
        </section>
      </main>
    </div>
  );
}
