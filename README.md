# XRift World Template

XRiftで動作するWebXRワールドを作成するための公式テンプレートです。

## このワールドについて

「不思議の国のティーパーティ」は、明るい絵本風のアリスの庭を再現した 1 シーンのワールドです。巨大キノコと長いティーテーブル、池、トランプの兵隊、ハートのアーチ、木の上のチェシャ猫が並びます。

操作できるものは次の 3 つです。どれも照準を合わせてクリック（モバイルはタップ）すると反応し、同じインスタンスにいる全員に反映されます。

- **ティーカップ**: どのカップを押しても、テーブルのカップがそろって回転します。
- **キノコ**: 巨大キノコを押すと、傘が明るく光ります。
- **チェシャ猫**: 木の上の猫に話しかけると、ティーパーティへの案内札が現れます。

## 概要

このテンプレートは、XRift CLIで新しいワールドプロジェクトを作成する際に使用されます。React Three Fiber、Rapier物理エンジン、Three.jsを使用した3Dワールドの基本構成がセットアップ済みで、すぐに開発を始められます。

## このテンプレートに含まれる機能

- **React Three Fiber**: Reactコンポーネントとして3Dシーンを構築
- **Rapier物理エンジン**: リアルな物理演算（衝突判定、重力など）
- **Three.js**: WebGLベースの3Dグラフィックス
- **Module Federation**: XRiftプラットフォームでの動的読み込み対応（`three/addons` を shared 依存として利用可能）
- **TypeScript**: 型安全な開発環境
- **サンプルワールド**: 物理演算やオブジェクト配置の実装例

## 使い方

### 1. XRift CLIをインストール

```bash
npm install -g @xrift/cli
```

### 2. XRiftにログイン

```bash
xrift login
```

### 3. 新しいワールドプロジェクトを作成

```bash
xrift create world my-world
```

### 4. 開発サーバーを起動

```bash
cd my-world
npm install
npm run dev
```

ブラウザで http://localhost:5173 を開くと、一人称視点でワールドを確認できます。

| 操作 | キー |
|------|------|
| 視点操作 | 画面クリックでマウスロック → マウス移動 |
| 移動 | W / A / S / D |
| 上昇 / 下降 | E・Space / Q |
| インタラクト | 照準を合わせてクリック |
| マウスロック解除 | ESC |

### 5. ビルド

```bash
npm run build
```

## 開発コマンド

```bash
# 開発サーバー起動（ホットリロード有効）
npm run dev

# プロダクションビルド
npm run build

# ビルド結果のプレビュー
npm run preview

# TypeScript型チェック
npm run typecheck
```

## 物理設定（physics）

xrift.jsonの`world.physics`セクションでワールドの物理動作をカスタマイズできます。

| 設定 | 型 | デフォルト | 説明 |
|------|-----|---------|------|
| `gravity` | number | 9.81 | 重力の強さ |
| `allowInfiniteJump` | boolean | true | 無限ジャンプを許可するか |
| `allowFly` | boolean | true | 浮遊モード（フライモード）を許可するか |
| `respawnThreshold` | number | -10 | この高さ（Y 座標）を下回るとスポーン地点へ戻す。スポーン地点より低くする |

### 例：アスレチックワールド（無限ジャンプ禁止）

```json
{
  "world": {
    "physics": {
      "allowInfiniteJump": false
    }
  }
}
```

### 例：低重力ワールド

```json
{
  "world": {
    "physics": {
      "gravity": 3.0
    }
  }
}
```

## AI Agent Skills

AIコーディングエージェントを使ってワールドを制作する場合、以下のコマンドでXRiftワールド制作に必要な情報をエージェントに取り込めます。

```bash
npx skills add WebXR-JP/xrift-skills
```

対応エージェント: Claude Code, Cursor, Copilot, Codex 等（40以上）

## ドキュメント

ワールド開発の詳細（アセットの読み込み、SpawnPoint、Interactable、useInstanceStateなど）については、公式ドキュメントをご覧ください。

**[docs.xrift.net](https://docs.xrift.net)**

## 関連リンク

- [xrift-world-components](https://github.com/WebXR-JP/xrift-world-components) - ワールド開発用コンポーネントライブラリ
- [xrift-cli](https://github.com/WebXR-JP/xrift-cli) - XRift CLI
- [XRift](https://xrift.net) - XRiftプラットフォーム

## サポート

- Issues: [GitHub Issues](https://github.com/WebXR-JP/xrift-world-template/issues)

## ライセンス

MIT

## agent-workspace での開発

このリポジトリは [usaturn/agent-workspace](https://github.com/usaturn/agent-workspace) の登録プロジェクト（XRift のワールドの確認用の見本）です。制作・検証・公開の規則は agent-workspace の `.agents/projects/hand-deck-world01.md` にあり、このリポジトリの `AGENTS.md`・`CLAUDE.md` と食い違うときはそちらを優先します。

- テンプレート: `WebXR-JP/xrift-world-template` の `21af15dfded7c0abc6493eed4f486782dc01f9e6`（`xrift create world` で生成）
- 検証入口: `./scripts/verify.sh`（依存の導入・型チェック・`dist/` を消してからのビルド・`xrift check`。警告も失敗にする）
- CI: PR と `main` への push で、GitHub Actions のチェック `verify` が同じ入口 `./scripts/verify.sh` を実行する（Node 24、XRift CLI 0.26.0）
- 開発サーバー: `npm ci` の後に `npm run dev`。表示された `Local:` の URL を開き、Ctrl-C で止める
- `.xrift/` は commit しない（テンプレートに含まれていた作者のワールド ID を持ち込まないため）
