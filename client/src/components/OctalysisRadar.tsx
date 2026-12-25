import { useRef } from 'react';
import {
  CLOCKWISE_DRIVES,
  OCTALYSIS_RUBRIC,
  type CoreDriveId,
  type OctalysisEvaluation,
  type OctalysisScores,
} from '@octalysis/shared';
import { Download } from 'lucide-react';
import { downloadTextFile } from '../lib/api.js';

interface Props {
  evaluation: OctalysisEvaluation;
  compareScores?: OctalysisScores;
  title?: string;
  selectedDrive?: CoreDriveId;
  onSelectDrive?: (id: CoreDriveId) => void;
  compact?: boolean;
}

const DRIVES_BY_ID = Object.fromEntries(
  OCTALYSIS_RUBRIC.core_drives.map((d) => [d.id, d]),
);

export function OctalysisRadar({
  evaluation,
  compareScores,
  title = '八爪遊戲化課程診斷雷達圖',
  selectedDrive,
  onSelectDrive,
  compact = false,
}: Props) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const width = 760;
  const height = compact ? 540 : 620;
  const cx = 380;
  const cy = compact ? 270 : 300;
  const maxR = compact ? 165 : 178;

  const pt = (angleDeg: number, r: number): [number, number] => {
    const rad = (angleDeg * Math.PI) / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  };

  const buildPolygon = (scores: OctalysisScores) =>
    CLOCKWISE_DRIVES.map((id) => {
      const [x, y] = pt(DRIVES_BY_ID[id].angle_deg, maxR * (scores[id] / 10));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');

  const handleDownloadSvg = () => {
    if (!svgRef.current) return;
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const serialized = new XMLSerializer().serializeToString(clone);
    const safeName = title.replace(/[^\u4e00-\u9fffA-Za-z0-9_-]+/g, '_').slice(0, 40) || 'octalysis';
    downloadTextFile(`${safeName}-radar.svg`, serialized, 'image/svg+xml;charset=utf-8');
  };

  const summaryLine = `八角總分 ${evaluation.octalysis_score}/800（國小加權 ${evaluation.score_100}分 · ${evaluation.tier.grade}級）｜白帽 ${evaluation.white_hat_ratio}% / 黑帽 ${evaluation.black_hat_ratio}%｜內在 ${evaluation.intrinsic_ratio}%`;

  return (
    <div className="relative bg-white rounded-3xl border border-stone-200/80 shadow-sm p-3 sm:p-4">
      <div className="flex items-center justify-between mb-2 px-1 no-print">
        <span className="text-xs font-semibold text-stone-500">
          {onSelectDrive ? '👆 點擊任一爪子查看細部證據與評析' : 'Octalysis 標準八角幾何'}
        </span>
        <button
          type="button"
          onClick={handleDownloadSvg}
          className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer"
        >
          <Download size={13} />
          下載 SVG
        </button>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto select-none"
        role="img"
        aria-label={title}
      >
        <defs>
          <linearGradient id="octaStudioFill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#16a34a" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#d97706" stopOpacity="0.28" />
          </linearGradient>
          <linearGradient id="octaCompareFill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#0284c7" stopOpacity="0.30" />
            <stop offset="100%" stopColor="#7c3aed" stopOpacity="0.22" />
          </linearGradient>
        </defs>

        <rect width={width} height={height} rx={20} fill="#fdfcf8" stroke="#e7e5e4" strokeWidth={1.2} />

        {!compact && (
          <>
            <text x={cx} y={34} textAnchor="middle" fontSize={18} fontWeight={700} fill="#14532d">
              {title}
            </text>
            <text x={cx} y={55} textAnchor="middle" fontSize={12} fill="#57534e">
              {evaluation.brand} · {evaluation.health_badge}
            </text>
          </>
        )}

        {/* White Hat / Black Hat subtle quadrant washes */}
        <rect
          x={40}
          y={compact ? 24 : 78}
          width={680}
          height={cy - (compact ? 24 : 78)}
          rx={16}
          fill="#ecfdf3"
          opacity={0.55}
        />
        <rect
          x={40}
          y={cy}
          width={680}
          height={(compact ? 516 : 526) - cy}
          rx={16}
          fill="#fef3c7"
          opacity={0.32}
        />
        <line
          x1={56}
          y1={cy}
          x2={704}
          y2={cy}
          stroke="#cbd5cb"
          strokeWidth={1}
          strokeDasharray="6 4"
        />
        <line
          x1={cx}
          y1={compact ? 38 : 92}
          x2={cx}
          y2={compact ? 500 : 514}
          stroke="#cbd5cb"
          strokeWidth={1}
          strokeDasharray="6 4"
        />

        {/* Quadrant corner legends */}
        <text x={56} y={compact ? 46 : 100} fontSize={11} fontWeight={700} fill="#15803d">
          ▲ 白帽動機（正向長效）
        </text>
        <text
          x={704}
          y={compact ? 46 : 100}
          textAnchor="end"
          fontSize={11}
          fontWeight={700}
          fill="#0f766e"
        >
          右腦 · 內在樂趣 ▶
        </text>
        <text x={56} y={compact ? 506 : 514} fontSize={11} fontWeight={700} fill="#b45309">
          ▼ 黑帽動機（短期張力／宜節制）
        </text>
        <text x={56} y={cy - 8} fontSize={10.5} fill="#57534e">
          ◀ 左腦 · 外在成就
        </text>
        <text x={704} y={cy - 8} textAnchor="end" fontSize={10.5} fill="#57534e">
          右腦 · 內在共鳴 ▶
        </text>

        {/* Concentric octagons */}
        {[2, 4, 6, 8, 10].map((level) => {
          const r = maxR * (level / 10);
          const poly = CLOCKWISE_DRIVES.map((id) => {
            const [x, y] = pt(DRIVES_BY_ID[id].angle_deg, r);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          }).join(' ');
          const [lx, ly] = pt(-90, r);
          return (
            <g key={level}>
              <polygon
                points={poly}
                fill="none"
                stroke={level === 10 ? '#b7d5be' : '#dce8de'}
                strokeWidth={level === 10 ? 1.8 : 1}
                strokeDasharray={level === 6 || level === 10 ? undefined : '4 4'}
              />
              <text x={lx + 6} y={ly + 4} fontSize={9.5} fill="#7c9684">
                {level}
              </text>
            </g>
          );
        })}

        {/* Spokes */}
        {CLOCKWISE_DRIVES.map((id) => {
          const [x, y] = pt(DRIVES_BY_ID[id].angle_deg, maxR);
          return (
            <line
              key={id}
              x1={cx}
              y1={cy}
              x2={x}
              y2={y}
              stroke="#d3e3d7"
              strokeWidth={1}
            />
          );
        })}

        {/* Optional comparison overlay (Before/After) */}
        {compareScores && (
          <polygon
            points={buildPolygon(compareScores)}
            fill="url(#octaCompareFill)"
            stroke="#0284c7"
            strokeWidth={2}
            strokeDasharray="6 4"
            strokeLinejoin="round"
          />
        )}

        {/* Main score polygon */}
        <polygon
          points={buildPolygon(evaluation.scores)}
          fill="url(#octaStudioFill)"
          stroke="#15803d"
          strokeWidth={2.6}
          strokeLinejoin="round"
        />

        {/* Interactive vertices & labels */}
        {CLOCKWISE_DRIVES.map((id) => {
          const meta = DRIVES_BY_ID[id];
          const sc = evaluation.scores[id];
          const [dx, dy] = pt(meta.angle_deg, maxR * (sc / 10));
          const [lx, lyRaw] = pt(meta.angle_deg, maxR + 28);
          let lxAdj = lx;
          let lyAdj = lyRaw;
          let anchor: 'start' | 'middle' | 'end' = 'middle';
          if ([-135, 180, 135].includes(meta.angle_deg)) {
            anchor = 'end';
            lxAdj -= 8;
          } else if ([-45, 0, 45].includes(meta.angle_deg)) {
            anchor = 'start';
            lxAdj += 8;
          }
          if (meta.angle_deg === -90) lyAdj -= 2;
          if (meta.angle_deg === 90) lyAdj += 12;

          const isSelected = selectedDrive === id;
          const dotColor =
            meta.hat === 'white' ? '#15803d' : meta.hat === 'black' ? '#b45309' : '#0f766e';

          return (
            <g
              key={id}
              onClick={() => onSelectDrive?.(id)}
              className={onSelectDrive ? 'cursor-pointer' : undefined}
            >
              {isSelected && (
                <circle
                  cx={dx}
                  cy={dy}
                  r={12}
                  fill={dotColor}
                  opacity={0.22}
                />
              )}
              <circle
                cx={dx}
                cy={dy}
                r={isSelected ? 7.5 : 5.5}
                fill={dotColor}
                stroke="#ffffff"
                strokeWidth={2.2}
              />
              <text
                x={lxAdj}
                y={lyAdj}
                textAnchor={anchor}
                fontSize={isSelected ? 14.5 : 13}
                fontWeight={isSelected ? 800 : 700}
                fill={isSelected ? '#14532d' : '#1c1917'}
              >
                {id} {meta.short_zh}{' '}
                <tspan fill={dotColor}>({sc})</tspan>
              </text>
            </g>
          );
        })}

        {/* Footer Summary Pill */}
        {!compact && (
          <>
            <rect
              x={34}
              y={554}
              width={692}
              height={46}
              rx={12}
              fill="#f3f6f1"
              stroke="#dce7da"
              strokeWidth={1}
            />
            <text x={cx} y={582} textAnchor="middle" fontSize={12.5} fontWeight={600} fill="#1c1917">
              {summaryLine}
            </text>
          </>
        )}
      </svg>
    </div>
  );
}
