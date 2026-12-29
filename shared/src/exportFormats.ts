import { getCourseContextSpec } from './courseContexts.js';
import type { CourseContextId, GeneratedCoursePlan } from './types.js';

export type ExportViewMode = 'teaching' | 'full';

function escapeXml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getTitlePrefix(courseType: CourseContextId, isOpenClass: boolean): string {
  switch (courseType) {
    case 'mandated':
      return isOpenClass ? '【部定領域公開觀課教案】' : '【部定領域遊戲化單元教案】';
    case 'club':
      return '【遊戲化社團課程】';
    case 'teacher_workshop':
      return '【遊戲化教師研習工作坊】';
    case 'senior_learning':
      return '【樂齡友善遊戲化課程】';
    default:
      return '【遊戲化校訂課程】';
  }
}

/**
 * Shared semantic HTML body used for Word (.doc), A4 PDF print view, and Google Docs Rich HTML copy.
 */
export function buildRichCourseBodyHtml(
  plan: GeneratedCoursePlan,
  view: ExportViewMode = 'full',
): string {
  const { params } = plan;
  const ctx = getCourseContextSpec(params.course_type);
  const titlePrefix = getTitlePrefix(params.course_type, params.is_open_class);

  const stepsHtml = plan.weekly_schedule
    .map(
      (row) => `
      <div class="step-card">
        <div class="step-header">
          <span class="badge">${escapeHtml(row.weeks_label)}</span>
          ${row.flow_plain_badge ? `<span class="badge-soft">${escapeHtml(row.flow_plain_badge)}</span>` : ''}
          <strong>${escapeHtml(row.mission_title)}</strong>
        </div>
        ${
          row.teacher_script
            ? `<div class="script-box"><strong>🗣️ 老師可以這樣說：</strong>「${escapeHtml(row.teacher_script)}」</div>`
            : ''
        }
        <p><strong>🧒 課堂活動流程：</strong>${escapeHtml(row.activities).replace(/\n/g, '<br>')}</p>
        <p class="meta-line"><strong>📍 場域與資源：</strong>${escapeHtml(row.venue_resources)} ｜ <strong>✅ 觀察／產出：</strong>${escapeHtml(row.assessment_output)}</p>
        ${
          row.classroom_tip
            ? `<p class="tip-line"><strong>🛟 現場小提示：</strong>${escapeHtml(row.classroom_tip)}</p>`
            : ''
        }
      </div>`,
    )
    .join('\n');

  const fullProfessionalSection =
    view === 'full'
      ? `
    <h2>四、${params.uses_moe_108 ? '108 課綱核心素養與學習重點（已查證原文）' : '核心學習目標與能力向度'}</h2>
    <table>
      <tr><th style="width:24%">總綱／核心理念</th><td>${plan.curriculum.general_core.map(escapeHtml).join('<br>')}</td></tr>
      <tr><th>領域素養／關鍵能力</th><td>${plan.curriculum.subject_core.map(escapeHtml).join('<br>')}</td></tr>
      <tr><th>學習表現／具體產出</th><td>${plan.curriculum.learning_performance.map(escapeHtml).join('<br>')}</td></tr>
      <tr><th>學習內容／主題內涵</th><td>${plan.curriculum.learning_content.map(escapeHtml).join('<br>')}</td></tr>
      <tr><th>議題融入／生活連結</th><td>${plan.curriculum.integrated_issues.map(escapeHtml).join('<br>')}</td></tr>
    </table>

    <h2>五、真實情境表現任務（GRASPS）與評量規準（Rubrics）</h2>
    <div class="box">
      <p><strong>目標：</strong>${escapeHtml(plan.grasps.goal)} ｜ <strong>角色：</strong>${escapeHtml(plan.grasps.role)} ｜ <strong>觀眾：</strong>${escapeHtml(plan.grasps.audience)}</p>
      <p><strong>情境：</strong>${escapeHtml(plan.grasps.situation)} ｜ <strong>成品：</strong>${escapeHtml(plan.grasps.product)}</p>
      <p><strong>成功標準：</strong>${escapeHtml(plan.grasps.standards)}</p>
    </div>
    <table>
      <tr><th>評量向度</th><th>高階表現（3分）</th><th>核心達標（2分）</th><th>起步支持（1分）</th></tr>
      ${plan.rubrics
        .map(
          (r) =>
            `<tr><td><strong>${escapeHtml(r.dimension)}</strong></td><td>${escapeHtml(r.gold)}</td><td>${escapeHtml(r.silver)}</td><td>${escapeHtml(r.bronze)}</td></tr>`,
        )
        .join('')}
    </table>`
      : '';

  const refsHtml =
    plan.reference_sources && plan.reference_sources.length > 0
      ? `<p><strong>📖 參考教材與來源：</strong>${plan.reference_sources
          .map((s) => (s.url ? `${escapeHtml(s.label)}（${escapeHtml(s.url)}）` : escapeHtml(s.label)))
          .join('、')}</p>`
      : '';

  return `
  <h1>${escapeHtml(titlePrefix)}${escapeHtml(params.title)}</h1>
  <div class="meta">
    <strong>課程類型：</strong>${escapeHtml(ctx.name_zh)}${params.publisher ? ` ｜ <strong>版本：</strong>${escapeHtml(params.publisher)}` : ''}<br/>
    <strong>學校／單位：</strong>${escapeHtml(plan.school_name)} ｜ <strong>對象：</strong>${escapeHtml(params.audience)}${params.grade ? `（國小 ${params.grade} 年級）` : ''}<br/>
    <strong>時間期程：</strong>${escapeHtml(params.time_summary)} ｜ <strong>領域／主題：</strong>${escapeHtml(params.subjects.join('、'))}
  </div>

  <h2>一、一分鐘備課重點</h2>
  <div class="box">
    <p><strong>🎯 這堂課想讓學生帶走的一句話：</strong>${escapeHtml(plan.ubd.big_idea)}</p>
    <p><strong>✨ 為什麼這堂課會好玩：</strong>${escapeHtml(plan.plain_summary?.why_kids_love_it || plan.design_rationale)}</p>
    <p><strong>🚀 開場情境與角色邀請：</strong>${escapeHtml(plan.plain_summary?.opening_hook_plain || `${plan.worldview.story_hook}（角色：${plan.worldview.hero_role}；載體：${plan.worldview.signature_artifact}）`)}</p>
    <p><strong>🧰 課前準備道具：</strong>${plan.minimal_props.map(escapeHtml).join('、')}</p>
    ${refsHtml}
  </div>

  <h2>二、上課步驟與引導腳本</h2>
  ${stepsHtml}

  <h2>三、差異化照顧與安全／觀課提醒</h2>
  <div class="box">
    <p><strong>🤝 不同程度學生怎麼帶：</strong>${escapeHtml(plan.differentiation_note)}</p>
    <p><strong>🛡️ 安全、資源與觀課提醒：</strong>${escapeHtml(plan.safety_and_resources)}</p>
  </div>
  ${fullProfessionalSection}`;
}

const SHARED_PRINT_CSS = `
  @page { size: A4; margin: 16mm; }
  body { font-family: "Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif; color: #1f2937; line-height: 1.65; font-size: 11pt; margin: 20px; }
  h1 { color: #064e3b; font-size: 17pt; border-bottom: 2px solid #047857; padding-bottom: 6px; margin-bottom: 10px; }
  h2 { color: #065f46; font-size: 13pt; margin-top: 18px; margin-bottom: 8px; page-break-after: avoid; }
  .meta { background: #ecfdf5; border: 1px solid #a7f3d0; padding: 10px 14px; border-radius: 6px; font-size: 10pt; margin-bottom: 14px; }
  .box { background: #f9fafb; border: 1px solid #e5e7eb; padding: 10px 14px; margin-bottom: 12px; border-radius: 6px; page-break-inside: avoid; }
  .step-card { border: 1px solid #d1d5db; padding: 10px 14px; margin-bottom: 10px; border-radius: 6px; page-break-inside: avoid; break-inside: avoid; }
  .step-header { margin-bottom: 6px; font-size: 11.5pt; }
  .badge { display: inline-block; background: #065f46; color: #fff; padding: 1px 8px; border-radius: 4px; font-size: 9.5pt; margin-right: 6px; }
  .badge-soft { display: inline-block; background: #fef3c7; color: #92400e; padding: 1px 8px; border-radius: 4px; font-size: 9.5pt; margin-right: 6px; }
  .script-box { background: #fffbeb; border-left: 3px solid #d97706; padding: 6px 10px; margin: 6px 0; }
  .meta-line { font-size: 9.5pt; color: #4b5563; margin: 4px 0; }
  .tip-line { font-size: 9.5pt; color: #065f46; margin: 4px 0; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 10pt; }
  th, td { border: 1px solid #d1d5db; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #ecfdf5; color: #064e3b; }
  @media print { body { margin: 0; } }
`;

/**
 * Clean A4 Print / Save-as-PDF standalone HTML document.
 */
export function buildPrintableHtmlDocument(
  plan: GeneratedCoursePlan,
  view: ExportViewMode = 'full',
): string {
  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(plan.params.title)}</title>
  <style>${SHARED_PRINT_CSS}</style>
</head>
<body>
${buildRichCourseBodyHtml(plan, view)}
</body>
</html>`;
}

/**
 * Plain-text fallback companion for Google Docs clipboard paste.
 */
export function buildPlainTextCourse(
  plan: GeneratedCoursePlan,
  view: ExportViewMode = 'full',
): string {
  const { params } = plan;
  const ctx = getCourseContextSpec(params.course_type);
  const titlePrefix = getTitlePrefix(params.course_type, params.is_open_class);
  const lines: string[] = [
    `${titlePrefix}${params.title}`,
    `課程類型：${ctx.name_zh}${params.publisher ? `（${params.publisher}版）` : ''}`,
    `學校／單位：${plan.school_name}｜對象：${params.audience}｜時間：${params.time_summary}`,
    '',
    '一、一分鐘備課重點',
    `・帶走的一句話：${plan.ubd.big_idea}`,
    `・為什麼好玩：${plan.plain_summary?.why_kids_love_it || plan.design_rationale}`,
    `・課前準備道具：${plan.minimal_props.join('、')}`,
    '',
    '二、上課步驟與引導腳本',
    ...plan.weekly_schedule.flatMap((row) => [
      `[${row.weeks_label}] ${row.flow_plain_badge ? `${row.flow_plain_badge} ` : ''}${row.mission_title}`,
      ...(row.teacher_script ? [`  老師可以這樣說：「${row.teacher_script}」`] : []),
      `  課堂活動：${row.activities}`,
      `  場域資源：${row.venue_resources}｜產出觀察：${row.assessment_output}`,
      ...(row.classroom_tip ? [`  現場小提示：${row.classroom_tip}`] : []),
      '',
    ]),
    '三、差異化照顧與安全／觀課提醒',
    `・差異化：${plan.differentiation_note}`,
    `・安全與觀課：${plan.safety_and_resources}`,
  ];

  if (view === 'full') {
    lines.push(
      '',
      `四、${params.uses_moe_108 ? '108 課綱學習重點' : '核心學習目標'}`,
      `・核心素養：${[...plan.curriculum.general_core, ...plan.curriculum.subject_core].join('；')}`,
      `・學習表現：${plan.curriculum.learning_performance.join('；')}`,
      `・學習內容：${plan.curriculum.learning_content.join('；')}`,
      `・融入議題：${plan.curriculum.integrated_issues.join('；')}`,
    );
  }
  return lines.join('\n');
}

// ---------- Pure-TypeScript STORE ZIP Builder (IEEE 802.3 CRC-32) ----------

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

interface ZipEntryInput {
  name: string;
  data: Uint8Array;
}

function buildStoreZip(entries: ZipEntryInput[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.data;
    const checksum = crc32(data);

    // Local File Header (30 bytes + name + data)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // signature
    lv.setUint16(4, 20, true); // version needed 2.0
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // compression method: STORE (0)
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0x5921, true); // mod date
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, data.length, true); // compressed size
    lv.setUint32(22, data.length, true); // uncompressed size
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true); // extra field length (0 — required for ODF mimetype!)
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    // Central Directory Header (46 bytes + name)
    const cdHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // signature
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // STORE
    cv.setUint16(12, 0, true); // mod time
    cv.setUint16(14, 0x5921, true); // mod date
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true); // extra
    cv.setUint16(32, 0, true); // comment
    cv.setUint16(34, 0, true); // disk start
    cv.setUint16(36, 0, true); // internal attrs
    cv.setUint32(38, 0, true); // external attrs
    cv.setUint32(42, offset, true); // relative offset of local header
    cdHeader.set(nameBytes, 46);

    centralParts.push(cdHeader);
    offset += localHeader.length + data.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); // EOCD signature
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const part of localParts) {
    out.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    out.set(part, pos);
    pos += part.length;
  }
  out.set(eocd, pos);
  return out;
}

// ---------- OASIS ODF 1.2 (.odt) Document Builder ----------

function odtParagraph(style: string, text: string): string {
  const lines = String(text ?? '').split('\n');
  return lines
    .map((line) => `<text:p text:style-name="${style}">${escapeXml(line)}</text:p>`)
    .join('');
}

function odtLabelParagraph(style: string, label: string, body: string): string {
  const lines = String(body ?? '').split('\n');
  const first = `<text:p text:style-name="${style}"><text:span text:style-name="Bold">${escapeXml(label)}</text:span>${escapeXml(lines[0] ?? '')}</text:p>`;
  const rest = lines
    .slice(1)
    .map((line) => `<text:p text:style-name="${style}">${escapeXml(line)}</text:p>`)
    .join('');
  return first + rest;
}

function odtTable(
  name: string,
  headers: string[],
  rows: string[][],
): string {
  const colCount = headers.length;
  const colDefs = Array.from({ length: colCount }, () => '<table:table-column/>').join('');
  const headerCells = headers
    .map(
      (h) =>
        `<table:table-cell table:style-name="CellHeader" office:value-type="string"><text:p text:style-name="TableHeaderText">${escapeXml(h)}</text:p></table:table-cell>`,
    )
    .join('');
  const bodyRows = rows
    .map((r) => {
      const cells = r
        .map(
          (val) =>
            `<table:table-cell table:style-name="CellBody" office:value-type="string">${odtParagraph('TableBodyText', val)}</table:table-cell>`,
        )
        .join('');
      return `<table:table-row>${cells}</table:table-row>`;
    })
    .join('');
  return `<table:table table:name="${escapeXml(name)}" table:style-name="CourseTable">${colDefs}<table:table-header-rows><table:table-row>${headerCells}</table:table-row></table:table-header-rows>${bodyRows}</table:table>`;
}

/**
 * Generate a standards-compliant OASIS ODF 1.2 OpenDocument Text (.odt) binary
 * compatible with LibreOffice Writer, Microsoft Word, Google Docs, and macOS Pages.
 */
export function buildOdtBytes(
  plan: GeneratedCoursePlan,
  view: ExportViewMode = 'full',
): Uint8Array {
  const { params } = plan;
  const ctx = getCourseContextSpec(params.course_type);
  const titlePrefix = getTitlePrefix(params.course_type, params.is_open_class);

  const bodyBlocks: string[] = [
    `<text:h text:style-name="TitleHeading" text:outline-level="1">${escapeXml(titlePrefix + params.title)}</text:h>`,
    odtLabelParagraph(
      'MetaBox',
      '課程類型：',
      `${ctx.name_zh}${params.publisher ? `（${params.publisher}版）` : ''}｜學校／單位：${plan.school_name}`,
    ),
    odtLabelParagraph(
      'MetaBox',
      '對象與時間：',
      `${params.audience}${params.grade ? `（國小 ${params.grade} 年級）` : ''}｜${params.time_summary}｜領域／主題：${params.subjects.join('、')}`,
    ),
    `<text:h text:style-name="SectionHeading" text:outline-level="2">一、一分鐘備課重點</text:h>`,
    odtLabelParagraph('BodyText', '這堂課讓學生帶走的一句話：', plan.ubd.big_idea),
    odtLabelParagraph(
      'BodyText',
      '為什麼這堂課會好玩：',
      plan.plain_summary?.why_kids_love_it || plan.design_rationale,
    ),
    odtLabelParagraph(
      'BodyText',
      '開場情境與角色邀請：',
      plan.plain_summary?.opening_hook_plain ||
        `${plan.worldview.story_hook}（角色：${plan.worldview.hero_role}；載體：${plan.worldview.signature_artifact}）`,
    ),
    odtLabelParagraph('BodyText', '課前準備道具：', plan.minimal_props.join('、')),
  ];

  if (plan.reference_sources && plan.reference_sources.length > 0) {
    bodyBlocks.push(
      odtLabelParagraph(
        'BodyText',
        '參考教材與來源：',
        plan.reference_sources
          .map((s) => (s.url ? `${s.label}（${s.url}）` : s.label))
          .join('、'),
      ),
    );
  }

  bodyBlocks.push(`<text:h text:style-name="SectionHeading" text:outline-level="2">二、上課步驟與引導腳本</text:h>`);

  for (const row of plan.weekly_schedule) {
    const stepHeading = `[${row.weeks_label}] ${row.flow_plain_badge ? `${row.flow_plain_badge} ` : ''}${row.mission_title}`;
    bodyBlocks.push(`<text:h text:style-name="StepHeading" text:outline-level="3">${escapeXml(stepHeading)}</text:h>`);
    if (row.teacher_script) {
      bodyBlocks.push(odtLabelParagraph('ScriptBox', '老師可以這樣說：', `「${row.teacher_script}」`));
    }
    bodyBlocks.push(odtLabelParagraph('BodyText', '課堂活動流程：', row.activities));
    bodyBlocks.push(
      odtLabelParagraph(
        'SubText',
        '場域與觀察產出：',
        `${row.venue_resources} ｜ ${row.assessment_output}`,
      ),
    );
    if (row.classroom_tip) {
      bodyBlocks.push(odtLabelParagraph('TipBox', '現場小提示：', row.classroom_tip));
    }
  }

  bodyBlocks.push(`<text:h text:style-name="SectionHeading" text:outline-level="2">三、差異化照顧與安全／觀課提醒</text:h>`);
  bodyBlocks.push(odtLabelParagraph('BodyText', '不同程度學生怎麼帶：', plan.differentiation_note));
  bodyBlocks.push(odtLabelParagraph('BodyText', '安全、資源與觀課提醒：', plan.safety_and_resources));

  if (view === 'full') {
    bodyBlocks.push(
      `<text:h text:style-name="SectionHeading" text:outline-level="2">四、${escapeXml(
        params.uses_moe_108 ? '108 課綱核心素養與學習重點（已查證原文）' : '核心學習目標與能力向度',
      )}</text:h>`,
    );
    bodyBlocks.push(
      odtTable(
        'CurriculumTable',
        ['項目', '內容'],
        [
          ['總綱／核心理念', plan.curriculum.general_core.join('\n')],
          ['領域素養／關鍵能力', plan.curriculum.subject_core.join('\n')],
          ['學習表現／具體產出', plan.curriculum.learning_performance.join('\n')],
          ['學習內容／主題內涵', plan.curriculum.learning_content.join('\n')],
          ['議題融入／生活連結', plan.curriculum.integrated_issues.join('\n')],
        ],
      ),
    );

    bodyBlocks.push(
      `<text:h text:style-name="SectionHeading" text:outline-level="2">五、表現任務（GRASPS）與評量規準（Rubrics）</text:h>`,
    );
    bodyBlocks.push(
      odtLabelParagraph(
        'BodyText',
        '任務設定：',
        `目標：${plan.grasps.goal}｜角色：${plan.grasps.role}｜觀眾：${plan.grasps.audience}｜成品：${plan.grasps.product}`,
      ),
    );
    bodyBlocks.push(
      odtTable(
        'RubricsTable',
        ['評量向度', '高階表現（3分）', '核心達標（2分）', '起步支持（1分）'],
        plan.rubrics.map((r) => [r.dimension, r.gold, r.silver, r.bronze]),
      ),
    );
  }

  const contentXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content
  xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"
  xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"
  xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"
  xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"
  office:version="1.2">
  <office:font-face-decls>
    <style:font-face style:name="Noto Sans CJK TC" svg:font-family="&apos;Noto Sans CJK TC&apos;, &apos;Microsoft JhengHei&apos;, sans-serif" xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0"/>
  </office:font-face-decls>
  <office:automatic-styles>
    <style:style style:name="Bold" style:family="text">
      <style:text-properties fo:font-weight="bold" style:font-weight-asian="bold"/>
    </style:style>
    <style:style style:name="TitleHeading" style:family="paragraph">
      <style:paragraph-properties fo:margin-top="0cm" fo:margin-bottom="0.3cm" fo:border-bottom="1.5pt solid #047857" fo:padding-bottom="0.15cm"/>
      <style:text-properties style:font-name="Noto Sans CJK TC" style:font-name-asian="Noto Sans CJK TC" fo:font-size="16pt" style:font-size-asian="16pt" fo:font-weight="bold" style:font-weight-asian="bold" fo:color="#064e3b"/>
    </style:style>
    <style:style style:name="SectionHeading" style:family="paragraph">
      <style:paragraph-properties fo:margin-top="0.45cm" fo:margin-bottom="0.18cm" fo:keep-with-next="always"/>
      <style:text-properties style:font-name="Noto Sans CJK TC" style:font-name-asian="Noto Sans CJK TC" fo:font-size="13pt" style:font-size-asian="13pt" fo:font-weight="bold" style:font-weight-asian="bold" fo:color="#065f46"/>
    </style:style>
    <style:style style:name="StepHeading" style:family="paragraph">
      <style:paragraph-properties fo:margin-top="0.3cm" fo:margin-bottom="0.1cm" fo:keep-with-next="always"/>
      <style:text-properties style:font-name="Noto Sans CJK TC" style:font-name-asian="Noto Sans CJK TC" fo:font-size="11.5pt" style:font-size-asian="11.5pt" fo:font-weight="bold" style:font-weight-asian="bold" fo:color="#111827"/>
    </style:style>
    <style:style style:name="MetaBox" style:family="paragraph">
      <style:paragraph-properties fo:background-color="#ecfdf5" fo:padding="0.15cm" fo:margin-bottom="0.06cm"/>
      <style:text-properties style:font-name="Noto Sans CJK TC" style:font-name-asian="Noto Sans CJK TC" fo:font-size="10pt" style:font-size-asian="10pt" fo:color="#064e3b"/>
    </style:style>
    <style:style style:name="ScriptBox" style:family="paragraph">
      <style:paragraph-properties fo:background-color="#fffbeb" fo:border-left="2.5pt solid #d97706" fo:padding="0.15cm" fo:margin-bottom="0.1cm"/>
      <style:text-properties style:font-name="Noto Sans CJK TC" style:font-name-asian="Noto Sans CJK TC" fo:font-size="10.5pt" style:font-size-asian="10.5pt" fo:color="#78350f"/>
    </style:style>
    <style:style style:name="TipBox" style:family="paragraph">
      <style:paragraph-properties fo:background-color="#f0fdf4" fo:padding="0.12cm" fo:margin-bottom="0.15cm"/>
      <style:text-properties style:font-name="Noto Sans CJK TC" style:font-name-asian="Noto Sans CJK TC" fo:font-size="9.5pt" style:font-size-asian="9.5pt" fo:color="#065f46"/>
    </style:style>
    <style:style style:name="BodyText" style:family="paragraph">
      <style:paragraph-properties fo:margin-bottom="0.12cm" fo:line-height="145%"/>
      <style:text-properties style:font-name="Noto Sans CJK TC" style:font-name-asian="Noto Sans CJK TC" fo:font-size="10.5pt" style:font-size-asian="10.5pt" fo:color="#1f2937"/>
    </style:style>
    <style:style style:name="SubText" style:family="paragraph">
      <style:paragraph-properties fo:margin-bottom="0.1cm"/>
      <style:text-properties style:font-name="Noto Sans CJK TC" style:font-name-asian="Noto Sans CJK TC" fo:font-size="9.5pt" style:font-size-asian="9.5pt" fo:color="#4b5563"/>
    </style:style>
    <style:style style:name="CourseTable" style:family="table">
      <style:table-properties style:width="17.8cm" table:align="margins"/>
    </style:style>
    <style:style style:name="CellHeader" style:family="table-cell">
      <style:table-cell-properties fo:background-color="#ecfdf5" fo:border="0.5pt solid #9ca3af" fo:padding="0.15cm"/>
    </style:style>
    <style:style style:name="CellBody" style:family="table-cell">
      <style:table-cell-properties fo:border="0.5pt solid #d1d5db" fo:padding="0.15cm"/>
    </style:style>
    <style:style style:name="TableHeaderText" style:family="paragraph">
      <style:text-properties style:font-name="Noto Sans CJK TC" style:font-name-asian="Noto Sans CJK TC" fo:font-size="10pt" style:font-size-asian="10pt" fo:font-weight="bold" style:font-weight-asian="bold" fo:color="#064e3b"/>
    </style:style>
    <style:style style:name="TableBodyText" style:family="paragraph">
      <style:paragraph-properties fo:line-height="135%"/>
      <style:text-properties style:font-name="Noto Sans CJK TC" style:font-name-asian="Noto Sans CJK TC" fo:font-size="9.5pt" style:font-size-asian="9.5pt" fo:color="#1f2937"/>
    </style:style>
  </office:automatic-styles>
  <office:body>
    <office:text>
      ${bodyBlocks.join('\n      ')}
    </office:text>
  </office:body>
</office:document-content>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-styles
  xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"
  xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"
  office:version="1.2">
  <office:automatic-styles>
    <style:page-layout style:name="A4Layout">
      <style:page-layout-properties fo:page-width="21cm" fo:page-height="29.7cm" fo:margin-top="1.6cm" fo:margin-bottom="1.6cm" fo:margin-left="1.6cm" fo:margin-right="1.6cm"/>
    </style:page-layout>
  </office:automatic-styles>
  <office:master-styles>
    <style:master-page style:name="Standard" style:page-layout-name="A4Layout"/>
  </office:master-styles>
</office:document-styles>`;

  const manifestXml = `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">
  <manifest:file-entry manifest:full-path="/" manifest:version="1.2" manifest:media-type="application/vnd.oasis.opendocument.text"/>
  <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
  <manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/>
</manifest:manifest>`;

  const encoder = new TextEncoder();
  // ODF 1.2 specification requires `mimetype` as the very first, uncompressed entry
  return buildStoreZip([
    { name: 'mimetype', data: encoder.encode('application/vnd.oasis.opendocument.text') },
    { name: 'META-INF/manifest.xml', data: encoder.encode(manifestXml) },
    { name: 'styles.xml', data: encoder.encode(stylesXml) },
    { name: 'content.xml', data: encoder.encode(contentXml) },
  ]);
}
