# js-opencc

> 純 JavaScript 簡繁轉換。用保護詞典鎖定小說人名、指定術語譯法，其餘正文照常轉換。

[![npm version](https://img.shields.io/npm/v/js-opencc.svg)](https://www.npmjs.com/package/js-opencc) [![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

[简体中文](README.md) · [繁體中文](README.zh-Hant.md)

```bash
npm install js-opencc
```

```typescript
import { createConverter } from "js-opencc";

const convert = await createConverter({ from: "cn", to: "twp" }, [
  ["宁小雨", "宁小雨"],       // 保留角色名的原字形
  ["路由器", "數據分流器"],   // 指定整條術語的譯法
]);
convert("宁小雨发现了路由器"); // 宁小雨發現了數據分流器
```

## ✨ 特性

- **純 JavaScript** —— 無需編譯，瀏覽器 / Node.js / Deno 通用，零執行時相依
- **人名與術語保護** —— `protectedDict` 在原文中比對詞條，正文轉換完成後再放回指定寫法。上例中的「发现」正常轉為「發現」，術語中的「數據」也保留了指定字形。
- **直接同步 OpenCC 官方字典** —— 上游漂移會中止同步，不靜默產出錯誤結果
- **對齊 OpenCC 官方用例** —— 19 個 config、583 條期望全量比對，隨字典同步重新整理
- **按方向載入** —— ESM 主入口只載入目前轉換方向需要的詞典。
- **TypeScript 原生支援 · UMD + ESM** —— 完整型別定義，CDN 與現代模組系統通用

## 支援的地區代碼

| 代碼 | 說明 |
| --- | --- |
| `cn` | 簡體中文（中國大陸） |
| `tw` | 繁體中文（台灣） |
| `twp` | 繁體中文（台灣）+ 詞彙轉換（软件 → 軟體） |
| `hk` | 繁體中文（香港） |
| `hkp` | 繁體中文（香港）+ 詞彙轉換（伍迪·艾伦 → 活地·亞倫） |
| `jp` | 日本新字體 |
| `seal` | 小篆（Unicode 18.0 篆書區塊，實驗性） |
| `t` | OpenCC 標準繁體 |

八個代碼任意組合，`from` 和 `to` 各取其一。

`seal` 是上游在 2026-09 新加的小篆對照（`t2seal` / `seal2t` / `s2seal`），我們照單實作，也照上游的說法講清楚：它標為**實驗性、僅供探索性研究**，輸出落在 U+3D000–U+3FC3F，**沒有對應字型就是一片豆腐塊**。想做印章字形的視覺效果，這條路多半不是你要的（該找的是篆書字型或字形庫）；要的是與 OpenCC 逐 config 對齊的行為，它就是。字典按需載入：只有真的轉小篆才會拉那 4 本，`js-opencc` 主入口的其他方向體積不變；UMD `full` bundle 是例外，帶了就是帶了（差值見下面的 Bundle 大小）。

**執行環境**：Node.js ≥ 22.12（需要 `require()` ESM 的支援，更低版本 CJS `require("js-opencc")` 會失敗）；瀏覽器 / Deno 不受限。

## 用法

### ES Module（Node.js / 現代瀏覽器）

```typescript
import { createConverter } from "js-opencc";

const cn2tw = await createConverter({ from: "cn", to: "tw" });
cn2tw("软件"); // 軟件

// to: "twp" 在 tw 基礎上加大陸↔台灣詞彙映射
const cn2twp = await createConverter({ from: "cn", to: "twp" });
cn2twp("软件"); // 軟體

const hk2cn = await createConverter({ from: "hk", to: "cn" });
hk2cn("軟件"); // 软件

// 小篆（實驗性）：輸出落在 U+3D000–U+3FC3F，多數環境沒有字型，看到的是豆腐塊
const t2seal = await createConverter({ from: "t", to: "seal" });
t2seal("天地"); // U+3D003 U+3F85A

// 反向一次呼叫到位。上游只有 seal2t.json，簡體重寫要自己串 seal2t | t2s；
// 這裡 from/to 照常寫即可，兩段鏈在同一條管線裡跑完
const seal2cn = await createConverter({ from: "seal", to: "cn" });
seal2cn(String.fromCodePoint(0x3d003, 0x3f85a)); // 天地
```

### CDN（瀏覽器）

三個 bundle 都註冊全域 `OpenCC`，**同一頁面只引入其中一個**；每個 bundle 只接受自己支援的方向，傳別的方向會直接拋錯（`seal` 只在完整版裡，`cn2t` / `t2cn` 傳它會拿到 `does not carry 'to: seal' — use the full bundle`）。

```html
<!-- 完整版：任意方向 -->
<script src="https://cdn.jsdelivr.net/npm/js-opencc/dist/umd/full.min.js"></script>
<script>
  OpenCC.Converter({ from: "cn", to: "tw" })("软件"); // 軟件
</script>

<!-- 僅簡體→繁體：只傳 to -->
<script src="https://cdn.jsdelivr.net/npm/js-opencc/dist/umd/cn2t.min.js"></script>
<script>
  OpenCC.Converter({ to: "tw" })("软件"); // 軟件
</script>

<!-- 僅繁體→簡體（最小）：只傳 from -->
<script src="https://cdn.jsdelivr.net/npm/js-opencc/dist/umd/t2cn.min.js"></script>
<script>
  OpenCC.Converter({ from: "tw" })("軟件"); // 软件
</script>
```

## 自訂字典

### `protectedDict`：硬保護字典

`createConverter` 第二參數是 js-opencc 唯一的自訂字典入口，**優先級高於所有 OpenCC 內建字典**。命中欄位在轉換前被 PUA 佔位符替換，OpenCC 引擎完全看不到原欄位，轉換完成後再還原。

```typescript
const protectedDict = [
  ["自行車", "自行車"], // 鎖定不變：t2s 時強制保持繁體
  ["周杰伦", "周杰倫"], // 自訂譯名：s2t 時按你的方式轉（鍵須為簡體才會命中）
  ["公司术语", "Company Term"],
];

const convert = await createConverter({ from: "tw", to: "cn" }, protectedDict);
convert("自行車"); // 自行車 —— 不會被轉成「自行车」

// 鍵和值相同 = 鎖定：這個詞在任何方向上都原樣保留
const keep = await createConverter({ from: "cn", to: "tw" }, [["头发", "头发"]]);
keep("头发和发现"); // 头发和發現 —— 只有「发现」被轉了
```

**典型用例**：鎖定人名 / 品牌 / 術語（`from === to`）、覆蓋 OpenCC 的預設譯法、把領域術語批次映射到統一規範。

**匹配規則**：

- 多條規則的鍵重疊時套用**最長匹配**（「中国人民」優先於「中国」）
- 同一個鍵有多條規則：後寫覆蓋前寫
- 規則裡的 **PUA 字元** U+E000..U+F8FF（內部佔位符段）會被靜默剝掉，剝完為空的條目整條跳過。規則來自終端使用者（貼上 / 匯入 / localStorage 裡的歷史資料）時不必自己先洗

### v1.4.7 開發版：在小說處理和簡繁轉換工具中重複使用規則

小說處理和簡繁轉換工具匯出的 TXT 每行儲存一條規則，定位字元右側是完整譯名。用 `parseProtectedDict` 讀取這類檔案，英文譯名中的空格會保留。讀取 OpenCC 上游詞典時用 `parseOpenCCDict`，它按空白分隔候選詞並取第一項。

```typescript
import { createConverter, parseProtectedDict } from "js-opencc";

const rules = parseProtectedDict("纽约\tNew York\n宁小雨\t宁小雨");
const convert = await createConverter({ from: "cn", to: "tw" }, rules);
convert("宁小雨发现纽约"); // 宁小雨發現New York
```

兩個工具的規則編輯器用 `sanitizeProtectedTerm` 清除詞條中的保留佔位字元，儲存前就能顯示引擎實際採用的寫法。批次處理時，每批檔案共用一個轉換器。首次建立 `cn → twp` 會平行載入 7 份詞典，載入函式的呼叫次數從 9 次減為 7 次。缺少必要詞典時會回報錯誤，修復後可重試。

### 從檔案載入（自動）

套件內自帶範本 [`data/custom/ProtectedDict.txt`](./data/custom/ProtectedDict.txt)，在不傳第二參數時**自動載入並套用**——直接編輯該檔案即可。格式與 OpenCC 上游字典一致：每行 `key<TAB>value`，`#` 開頭為註解。出廠狀態下所有規則都被註解掉。

> 僅 ESM/Node `createConverter` 入口生效（瀏覽器 / Deno 無 fs 時靜默跳過）。顯式傳第二參數（包括 `[]` 和 `""`）會繞過自動載入。要從別的路徑載入，自己 `parseOpenCCDict(fs.readFileSync(path, "utf8"))` 後傳入。

### UMD / CDN 中使用

UMD bundle 的 `Converter` 接受同樣的第二參數，但**不會**自動載入 `ProtectedDict.txt`（瀏覽器無 fs）：

```javascript
OpenCC.Converter({ from: "cn", to: "tw" }, [["北京", "東京"]])("我去北京"); // 我去東京

// v1.4.7 開發版可讀取工具匯出的保護詞典
const text = await fetch("/my-protected.txt").then((r) => r.text());
OpenCC.Converter({ from: "cn", to: "tw" }, OpenCC.parseProtectedDict(text));
```

### `CNTWPhrases`：`twp` 模式內建詞彙層

[`data/custom/CNTWPhrases.txt`](./data/custom/CNTWPhrases.txt) 在 OpenCC `s2twp` / `tw2sp` 之上補 41 條大陸↔台灣慣用語（「视频」↔「影片」、「鼠标」↔「滑鼠」）—— OpenCC 官方只做 TW 內部短語規範化，不收生活詞彙。走和 `protectedDict` 同一套硬覆蓋機制，優先級排在使用者字典之下、內建轉換鏈之上。

- **預設開啟**：`from: "twp"` 或 `to: "twp"`；`loadCustomPhrases: false` 關閉
- **套用方向**：目標是台灣詞彙（`to: "tw" / "twp"`）且來源不是 → 正向；來源是台灣詞彙且 `to: "cn"` → 反向；**其餘方向不套用**，包括顯式打開開關（往香港輸出裡塞台灣詞彙並非本意）
- 台灣側互轉（`twp → tw`）不套：「土豆」這類簡繁同形詞會被按大陸語義改寫成「馬鈴薯」，而台灣語境下它是花生

這 41 條和上游的重合情況、以及「一條都刪不得」的消融驗證，見 [`docs/comparison.md`](./docs/comparison.md)。

## API 一覽

主入口（`import from "js-opencc"`）與 UMD bundle 的公開 API：

| 名稱 | 用途 |
| --- | --- |
| `createConverter` | 推薦入口，按 `{ from, to }` 動態建構轉換函式（ESM / Node） |
| `Converter` | UMD 同步版本；參數同上，`cn2t` / `t2cn` 只接受各自方向 |
| `ProtectedConverter` | 把硬保護字典套在任意 inner converter 外面 |
| `parseOpenCCDict` | 解析 OpenCC 格式字典文字為 `[key, value][]` |
| `parseProtectedDict` | v1.4.7 開發版 · 解析保護詞典文字，保留目標詞中的空格 |
| `sanitizeProtectedTerm` | v1.4.7 開發版 · 編輯保護規則時清除鍵或譯名中的保留佔位字元，可比較前後值提示使用者 |
| `CustomConverter` | 單字典快速建構轉換函式（不含 OpenCC 內建字典） |
| `ConverterFactory` | 多字典分組鏈式轉換的底層 factory |
| `Trie` | 底層 Trie（`addWord` / `loadDict` / `convert` / `findLongestMatch`） |
| `HTMLConverter` | DOM 內文字節點批次轉換 + 還原 |

完整型別定義隨套件發布。`./core` 與 `./cn2t` / `./t2cn` 子入口提供更小的 surface。

## Bundle 大小

| 套件 | 大小（minified） | 說明 |
| --- | --- | --- |
| `full.min.js` | ~1.35 MB | 完整版，支援所有轉換方向（含小篆那 4 本字典） |
| `cn2t.min.js` | ~1.04 MB | 僅簡體 → 繁體 |
| `t2cn.min.js` | ~100 KB | 僅繁體 → 簡體（絕大多數字典是簡→繁向，反向資料小） |

收養小篆讓 `full.min.js` 從 ~1.13 MB 漲到 ~1.35 MB（gzip 後 +128 KB，即 +26%）；`cn2t` / `t2cn` 按設計不帶小篆，體積不動，
傳 `seal` 會拿到一條指向 `full` 的明確錯誤。

npm 安裝後佔 **6.6 MB**（tarball 2.8 MB）。每個 bundle 同時發未壓縮和 `.min.js` 兩份；這些 bundle 有 97% 是詞典字串，壓縮前後只差 3%。

## 和其他方案的關係

js-opencc 的 `Trie`、`ConverterFactory`、`HTMLConverter` 和地區代碼沿用了 opencc-js 的設計。兩個套件都支援簡繁轉換和自訂詞典。小說和術語表需要保留指定寫法時，js-opencc 可保護符合規則的片段，直到整個轉換流程結束。[opencc-js 專案](https://github.com/nk2028/opencc-js)

2026-12-06 實測，js-opencc 1.4.6 與 opencc-js 1.4.2 在 16 個共同設定的 568 項 OpenCC 預期輸出中，分別符合 564 項和 559 項。預設 `cn → twp` 下，「坐地铁买盒饭」分別轉為「坐捷運買便當」和「坐地鐵買盒飯」。保護規則、人名和術語的逐項輸出見[比較文件](./docs/comparison.md)。

官方 `opencc` 套件是另一個選擇：Node.js native binding，能用 Jieba 等擴充分詞，但依賴原生編譯（`node-gyp` + `node-addon-api`），純前端專案裡跑不起來。

## 同步與貢獻字典

```bash
npm run sync:opencc   # 從 OpenCC 官方拉取最新字典
npm run build         # 完整建置（含 sync + tsc + rollup）
npm run build:dist    # 跳過 sync，只跑 tsc + rollup
```

`sync:opencc` 不只是下載，它同時做五道**會中止**的對帳——上游變了而我們沒跟上時，寧可讓同步失敗，也不要靜默產出錯誤結果：

1. **字典檔案清單** —— 上游新增或刪除 `.txt` 且不在白名單裡，報錯要人裁決
2. **config 覆蓋面** —— 上游 `data/config` 裡每個 config 都必須落在「鏈比對名單」或「寫明理由的豁免名單」上，切段那兩份名單同樣要蓋全。這條單獨存在是因為下面兩道只按名單點名的 config 去取檔案：**名單少一條，執行照樣綠**，只是那條鏈從此沒人看（收養小篆時實測過——從名單刪掉 `s2seal`，套件毫無反應）。`test/upstream-contracts.test.ts` 離線盯同一件事，不連線也紅得下來
3. **轉換鏈** —— 14 條鏈逐個比對上游 config 的 `conversion_chain`，按步比：一側佔幾步就比幾步（小篆兩側各兩步）
4. **切段宣告** —— 19 個 config 的 `segmentation` 欄位**兩個方向都查**：我們切的上游不切了，以及上游新增了我們沒切的。後者尤其容易漏——什麼都不會報錯，只是從此少切一刀，地區詞彙又開始越界替換
5. **官方 testcases** —— fixture 與字典同一次快照重新整理，避免拿新字典去對舊用例

`STPhrases_GeneratedFromRegionalPhrases`（OpenCC 建置期產生的切分字典）由同步腳本按上游 `generate_st_phrases_from_regional_phrases.py` 的規則本地產生，不需要 OpenCC 的建置環境。

**反哺 OpenCC**：在 `data/custom/CNTWPhrases.txt` 追加詞條 → `npm run export:pr` 自動 fetch 上游 `TWPhrases.txt` 做 diff → 把清單提交給 [BYVoid/OpenCC](https://github.com/BYVoid/OpenCC)。

## 開發

```bash
npm test              # vitest run
npm run typecheck     # tsc --noEmit，涵蓋 src/、test/、scripts/
npm run lint          # ESLint 9 flat config
```

CI 在每次 release 時跑 build + test 後再 publish；`prepublishOnly` 鉤子給手動 `npm publish` 兜底。OpenCC 上游字典每兩週同步一次，只在內容真的有變化時才發布新版（`.opencc-sync.json` 內容雜湊偵測）。

## 從 v1.0.x 升級

自訂字典 API 在 v1.3 做過一次徹底重構，**完整變更見 [CHANGELOG.md](./CHANGELOG.md)**：

- 第二參數 `customDict` → `protectedDict`，行為從**軟覆蓋變成硬覆蓋**（命中規則後 OpenCC 內建字典不再處理這些欄位，機制保證）
- 移除 `applyCharFixes` 選項與 `data/custom/CharFixes.txt`，舊的字形保護訴求全部遷移到 `protectedDict`
- 若你依賴軟覆蓋的鏈式轉換（A→B 由使用者字典提供、B→C 由內建字典完成），改寫為直接 A→C

版本號策略：major 跟隨 OpenCC 上游大版本（OpenCC 1.x → js-opencc 1.x），minor / patch 由本專案自行迭代。

## License

Apache-2.0。隨套件發布的詞典資料來自 [OpenCC](https://github.com/BYVoid/OpenCC)，以同一協議再分發。
