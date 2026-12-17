// SRC#Studio「データを見る」の補助機能:
// 1. テキスト貼り付け（スクラッチパッド）用の見本データ
// 2. 生成 AI に渡すためのデータ書式リファレンス付きプロンプトテンプレート
// 3. ブラウザ単独での「試し戦闘（SRC#Web）」用 zip の組み立て

export const DATA_SAMPLES = {
  'robot.txt': `# ユニットデータの見本（robot.txt / unit.txt）
試作機アルファ
アルファ, あるふぁ, 試作機, 1, 2
陸, 5, M, 3200, 120
特殊能力
切り払いLv1=剣装備
3500, 140, 950, 100
AA-A, -.bmp
ビームサーベル,   1500, 1, 1, +15, -,  -,   -, AAAA, +10, 武
ビームライフル,   1300, 1, 4, +10, 8,  -,   -, AAAA,  +0, Ｐビ
フルバースト,     2400, 2, 5,  +5, -, 25, 110, AAAA, +15, ビ
`,
  'pilot.txt': `# パイロットデータの見本（pilot.txt）
アキラ
アキラ, あきら, 男性, 試作機, AAAA, 150
特殊能力
底力, 1
切り払いLv1, 3
145, 150, 150, 145, 150, 150, 強気
ＳＰ, 55, 加速, 1, 必中, 1, 熱血, 5, ひらめき, 8
-.bmp, -.mid
`,
  'pilot_message.txt': `# 戦闘メッセージの見本（pilot_message.txt）
アキラ
攻撃, いくぞ、アルファ！
攻撃(反撃), こっちから返す番だ！
回避, 甘い！ 見切っている！
ダメージ小, かすり傷だ！
ダメージ中, くっ、やるな……！
ダメージ大, まずい、装甲が持たない……！
破壊, しまった、ここまでか……！
フルバースト, 全出力解放……フルバースト！
`,
  'pilot_dialog.txt': `# 掛け合いメッセージの見本（pilot_dialog.txt）
アキラ
攻撃(対ライバル)
アキラ, お前をここで止める！
ライバル, 面白い、やってみろ！
`,
};

const AI_PROMPTS = {
  'robot.txt': `SRC（Simulation RPG Construction）および SRC# 互換のユニットデータ（robot.txt）を作成してください。

【出力ルール】
- SRC のプレーンテキスト書式のみをコードブロックで出力してください（説明文は最小限）。
- 1 ユニットのブロック構造を厳守してください:
  1行目: ユニット名
  2行目: 愛称, 読み仮名, ユニットクラス, パイロット数, アイテム数
  3行目: 移動可能地形(空/陸/水/宇), 移動力, サイズ(SS/S/M/L/LL), 修理費, 獲得経験値
  4行目: 「特殊能力」（特殊能力がある場合のみ。無ければ省略可）
  5行目以降: 特殊能力を 1 行 1 つ（例: バリア, 切り払いLv1, 修理装置 など。存在しない能力名は書かない）
  能力値行: HP, EN, 装甲, 運動性
  適応・画像行: 地形適応4文字(空陸水宇。例: AAAA / AA-A), 画像ファイル名（未定なら -.bmp）
  武器行（1行1武器）: 武器名, 攻撃力, 最小射程, 最大射程, 命中修正(+15等), 弾数(無ければ -), 消費EN(無ければ -), 必要気力(無ければ -), 地形適応4文字, クリティカル修正(+10等), 属性(武/Ｐ/ビ/実/突/Ｍ等。無ければ -)
- アビリティがある場合は「===」の行の後に記述してください。
- 全角カンマではなく半角カンマ「,」を使い、数値や「-」の列数を崩さないでください。
- 強さは一般のロボ系データパックの相場（HP 3000〜5000、装甲 800〜1300、運動性 85〜115、主力武器 1300〜2600 程度）を基準にしてください。

【見本】
${DATA_SAMPLES['robot.txt'].trim()}

【作成したいユニットの要望】
- 機体名・モチーフ: （ここに記入）
- 役割・特徴（近接/射撃/高機動/重装甲など）: （ここに記入）
- 武装のイメージ: （ここに記入）`,

  'pilot.txt': `SRC（Simulation RPG Construction）および SRC# 互換のパイロットデータ（pilot.txt）を作成してください。

【出力ルール】
- SRC のプレーンテキスト書式のみをコードブロックで出力してください。
- 1 パイロットのブロック構造を厳守してください:
  1行目: パイロット名
  2行目: 愛称, 読み仮名, 性別(男性/女性/-), ユニットクラス, 地形適応4文字(空陸水宇), 獲得経験値
  3行目: 「特殊能力」（特殊能力がある場合のみ）
  4行目以降: 特殊能力名, 習得レベル（例: 底力, 1 / 援護Lv1, 3 / 切り払いLv1, 5）
  能力値行: 格闘, 射撃, 命中, 回避, 技量, 反応, 性格(強気/普通/弱気/冷静/超強気)
  SP行: ＳＰ, 最大SP, スペシャルパワー名, 習得レベル, ...（必ず全角「ＳＰ」から始める）
  画像・BGM行: 顔画像ファイル名(未定なら -.bmp), BGMファイル名(未定なら -.mid)
- 全角カンマではなく半角カンマ「,」を使ってください。
- 能力値の相場は 120〜165 程度（主人公・エース級で 145〜165、一般兵で 110〜135）を基準にしてください。

【見本】
${DATA_SAMPLES['pilot.txt'].trim()}

【作成したいパイロットの要望】
- 名前・性格・口調: （ここに記入）
- 得意分野（格闘/射撃/回避/指揮/サポートなど）: （ここに記入）
- 搭乗ユニットクラス: （ここに記入）`,

  'pilot_message.txt': `SRC（Simulation RPG Construction）および SRC# 互換の戦闘メッセージ（pilot_message.txt）を作成してください。

【出力ルール】
- SRC のプレーンテキスト書式のみをコードブロックで出力してください。
- 1行目にパイロット名（pilot.txt と完全一致）、2行目以降に「シチュエーション名, セリフ」を 1 行 1 件で並べてください。
- 基本シチュエーションを網羅してください: 攻撃 / 攻撃(反撃) / 回避 / ダメージ小 / ダメージ中 / ダメージ大 / 破壊
- 必殺武器があれば、武器名をそのままシチュエーション名にして専用セリフを追加してください。
- 1 行が長くなりすぎないよう 25〜35 文字程度を目安にしてください（改行は「;」区切り）。

【見本】
${DATA_SAMPLES['pilot_message.txt'].trim()}

【作成したいキャラの要望】
- パイロット名: （ここに記入）
- 性格・一人称・口調: （ここに記入）
- 専用セリフを入れたい武器名: （ここに記入）`,

  'pilot_dialog.txt': `SRC（Simulation RPG Construction）および SRC# 互換の掛け合いメッセージ（pilot_dialog.txt）を作成してください。

【出力ルール】
- SRC のプレーンテキスト書式のみをコードブロックで出力してください。
- 1行目に基準となるパイロット名、2行目にシチュエーション（例: 攻撃(対ライバル)）、3行目以降に「話者名, セリフ」を並べてください。

【見本】
${DATA_SAMPLES['pilot_dialog.txt'].trim()}

【作成したい掛け合いの要望】
- 組み合わせ（キャラA vs キャラB）: （ここに記入）
- 関係性と雰囲気: （ここに記入）`,
};

export function normalizeDataKind(fileName) {
  const base = String(fileName ?? '').split('/').at(-1).toLowerCase();
  if (base === 'pilot.txt') return 'pilot.txt';
  if (base === 'pilot_message.txt') return 'pilot_message.txt';
  if (base === 'pilot_dialog.txt') return 'pilot_dialog.txt';
  return 'robot.txt';
}

export function aiPromptFor(fileName) {
  return AI_PROMPTS[normalizeDataKind(fileName)] ?? AI_PROMPTS['robot.txt'];
}

/** 15×15 平地のマップ（SRC#Web でドラッグスクロールできる最小サイズ） */
function plainMap15x15() {
  const cells = Array(15 * 15).fill('0,0');
  return ['MapData', '', '15,15', ...cells, ''].join('\r\n');
}

const FALLBACK_UNIT_NAME = '試し戦闘ダミー機';
const FALLBACK_PILOT_NAME = '試し戦闘パイロット';
const FALLBACK_ENEMY_PILOT_NAME = '試し戦闘敵兵(ザコ)';

function fallbackUnitText(unitClass) {
  const cls = unitClass || '汎用';
  return [
    '# 試し戦闘用の仮ユニット（データにユニットが無いときに自動補完）',
    FALLBACK_UNIT_NAME,
    `ダミー機, だみーき, ${cls}, 1, 2`,
    '空陸, 5, M, 2500, 100',
    '3200, 120, 850, 95',
    'AAAA, -.bmp',
    '近接攻撃, 1300, 1, 1, +10, -, -, -, AAAA, +5, 武',
    '射撃攻撃, 1200, 1, 4, +10, 8, -, -, AAAA, +0, Ｐ',
    '',
  ].join('\r\n');
}

function fallbackPilotText(unitClass) {
  const cls = unitClass || '汎用';
  return [
    '# 試し戦闘用の仮パイロット（データにパイロットが無いときに自動補完）',
    FALLBACK_PILOT_NAME,
    `テスト, てすと, -, ${cls}, AAAA, 120`,
    '140, 140, 140, 140, 140, 140, 普通',
    'ＳＰ, 50, 必中, 1, 熱血, 1, ひらめき, 1',
    '-.bmp, -.mid',
    '',
    FALLBACK_ENEMY_PILOT_NAME,
    `敵兵, てきへい, -, ${cls}, AAAA, 100`,
    '120, 120, 120, 120, 120, 120, 普通',
    '-.bmp, -.mid',
    '',
  ].join('\r\n');
}

/**
 * テキストから最初のユニット名・クラス、またはパイロット名・クラスをゆるく拾う（試し戦闘の相手補完用）。
 */
function parseSimpleNames(text, kind) {
  const out = [];
  const blocks = String(text ?? '').split(/\r?\n\s*\r?\n/);
  for (const b of blocks) {
    const lines = b.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#') && !l.startsWith('//'));
    if (lines.length < 2) continue;
    const name = lines[0];
    const cols = lines[1].split(',').map(s => s.trim());
    const cls = kind === 'unit' ? (cols[2] ?? '') : (cols[3] ?? '');
    if (name && cols.length >= 3) {
      out.push({ name, cls });
    }
  }
  return out;
}

/**
 * 「データを見る」で開いているデータ（フォルダ or スクラッチパッド）から、
 * ブラウザ単独の SRC#Web 試し戦闘 zip 用のファイル一覧を組み立てる。
 */
export async function buildTrialBundle({ kind, entry, entries, dataPath, dataText, scenario, readFile }) {
  const files = [];
  const norm = p => String(p ?? '').replace(/\\/g, '/').toLowerCase();
  const isScratchpad = !scenario || !dataPath || dataPath.startsWith('scratchpad/');

  let unitCandidates = [];
  let pilotCandidates = [];

  if (!isScratchpad && scenario) {
    const editedNorm = norm(dataPath);
    for (const p of scenario.files) {
      const lp = norm(p);
      if (/^\.srcsharp\//.test(lp) || lp === '試し戦闘.eve' || lp === '試し戦闘.map') continue;
      if (!/^(data|bitmap|midi|sound)\//i.test(lp)) continue;
      const raw = lp === editedNorm ? dataText : await readFile(p);
      files.push({ path: p, data: raw });
      if (/^data\/.*(^|\/)(robot|unit)\.txt$/i.test(lp)) {
        const txt = typeof raw === 'string' ? raw : new TextDecoder('utf-8').decode(raw);
        unitCandidates.push(...parseSimpleNames(txt, 'unit'));
      } else if (/^data\/.*(^|\/)pilot\.txt$/i.test(lp)) {
        const txt = typeof raw === 'string' ? raw : new TextDecoder('utf-8').decode(raw);
        pilotCandidates.push(...parseSimpleNames(txt, 'pilot'));
      }
    }
  } else {
    const fileName = normalizeDataKind(dataPath);
    files.push({ path: `Data/Trial/${fileName}`, data: dataText ?? '' });
    if (kind === 'unit') {
      unitCandidates = (entries ?? []).map(e => ({ name: e.name, cls: e.class ?? '' }));
    } else if (kind === 'pilot') {
      pilotCandidates = (entries ?? []).map(e => ({ name: e.name, cls: e.class ?? '' }));
    }
  }

  let allyUnit = kind === 'unit' && entry?.name ? entry.name : unitCandidates[0]?.name;
  let allyUnitClass = kind === 'unit' && entry?.class ? entry.class : unitCandidates[0]?.cls ?? '';
  let allyPilot = kind === 'pilot' && entry?.name ? entry.name : pilotCandidates[0]?.name;
  let allyPilotClass = kind === 'pilot' && entry?.class ? entry.class : pilotCandidates[0]?.cls ?? '';

  if (!allyUnit) {
    const cls = allyPilotClass || '汎用';
    files.push({ path: 'Data/Trial/unit_fallback.txt', data: fallbackUnitText(cls) });
    allyUnit = FALLBACK_UNIT_NAME;
    allyUnitClass = cls;
    unitCandidates.push({ name: FALLBACK_UNIT_NAME, cls });
  }
  if (!allyPilot) {
    const cls = allyUnitClass || '汎用';
    files.push({ path: 'Data/Trial/pilot_fallback.txt', data: fallbackPilotText(cls) });
    allyPilot = FALLBACK_PILOT_NAME;
    allyPilotClass = cls;
    pilotCandidates.push({ name: FALLBACK_PILOT_NAME, cls }, { name: FALLBACK_ENEMY_PILOT_NAME, cls });
  }

  const enemyUnit = unitCandidates.find(u => u.name !== allyUnit)?.name ?? allyUnit;
  let enemyPilot = pilotCandidates.find(p => p.name !== allyPilot && (p.name.includes('(ザコ)') || p.name.includes('(汎用)')))?.name
    ?? pilotCandidates.find(p => p.name !== allyPilot)?.name;
  if (!enemyPilot) {
    const cls = allyUnitClass || allyPilotClass || '汎用';
    files.push({ path: 'Data/Trial/pilot_enemy_fallback.txt', data: fallbackPilotText(cls) });
    enemyPilot = FALLBACK_ENEMY_PILOT_NAME;
  }

  const eve = [
    '# 試し戦闘（SRC#Studio の「データを見る」から生成）',
    `# 味方: ${allyUnit}／${allyPilot}　敵: ${enemyUnit}／${enemyPilot}`,
    'スタート:',
    'ChangeMap 試し戦闘.map',
    `Create 味方 "${allyUnit}" 0 "${allyPilot}" 30 6 8`,
    `Create 敵 "${enemyUnit}" 0 "${enemyPilot}" 30 10 8`,
    'Talk システム',
    `試し戦闘を開始します（味方: ${allyUnit}／${allyPilot} vs 敵: ${enemyUnit}／${enemyPilot}）。`,
    'End',
    'Exit',
    '',
    '全滅 敵:',
    'Talk システム',
    '試し戦闘に勝利しました。',
    'End',
    'GameClear',
    'Exit',
    '',
    '全滅 味方:',
    'Talk システム',
    '味方が全滅しました。',
    'End',
    'GameOver',
    'Exit',
    '',
  ].join('\r\n');

  files.push({ path: '試し戦闘.map', data: plainMap15x15() });
  files.push({ path: '試し戦闘.eve', data: eve });

  return {
    files,
    title: `${allyUnit}（試し戦闘）`,
    eveName: '試し戦闘.eve',
    allyUnit,
    allyPilot,
    enemyUnit,
    enemyPilot,
  };
}
