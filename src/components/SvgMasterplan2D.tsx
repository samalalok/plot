import React, { useMemo, useState } from 'react';
import {
  HOUSE_POLYGON_FT,
  OPEN_RESERVE_POLYGON_FT,
  PARK_POLYGON_FT,
  PLOTS,
  ROAD_POLYGONS_FT,
} from '../data/layoutData';
import type { Language, LivePlotRecord, PlotDefinition, PlotStatus } from '../types';
import { STATUS_LABELS } from '../i18n/translations';

interface SvgMasterplan2DProps {
  lang: Language;
  theme: 'dark' | 'light';
  inventoryMap: Record<string, LivePlotRecord>;
  overlayEnabled: boolean;
  statusFilter: PlotStatus | 'all';
  selectedPlotNo: string | null;
  onSelectPlot: (plot: PlotDefinition) => void;
  zoomPct: number;
}

const STATUS_FILL_DARK: Record<PlotStatus, string> = {
  available: '#059669',
  booked: '#d97706',
  sold: '#be123c',
};

const STATUS_FILL_LIGHT: Record<PlotStatus, string> = {
  available: '#10b981',
  booked: '#f59e0b',
  sold: '#e11d48',
};

function pointsToString(pts: [number, number][]): string {
  return pts.map(([x, z]) => `${x},${z}`).join(' ');
}

export const SvgMasterplan2D: React.FC<SvgMasterplan2DProps> = ({
  lang,
  theme,
  inventoryMap,
  overlayEnabled,
  statusFilter,
  selectedPlotNo,
  onSelectPlot,
  zoomPct,
}) => {
  const [hovered, setHovered] = useState<string | null>(null);
  const scale = useMemo(() => Math.max(0.6, Math.min(2.6, zoomPct / 100)), [zoomPct]);
  const isDark = theme === 'dark';

  return (
    <div
      className={`w-full h-full flex items-center justify-center overflow-auto ${
        isDark ? 'bg-[#060c18]' : 'bg-[#dce7f2]'
      }`}
    >
      <svg
        viewBox="-185 -220 440 420"
        className="w-full h-full transition-transform duration-200"
        style={{ transform: `scale(${scale})`, transformOrigin: 'center center' }}
        role="img"
        aria-label="Dewada Green 2D interactive residential plot layout"
      >
        {/* Background site plane */}
        <rect
          x="-220"
          y="-260"
          width="520"
          height="500"
          fill={isDark ? '#09111f' : '#d2dfeb'}
        />

        {/* Unplotted central parcel boundary */}
        <polygon
          points={pointsToString(OPEN_RESERVE_POLYGON_FT)}
          fill={isDark ? '#111c30' : '#c6d5cb'}
          stroke={isDark ? '#7c3aed' : '#9333ea'}
          strokeOpacity="0.45"
          strokeWidth="1.2"
          strokeDasharray="4 3"
        />

        {/* Roads */}
        {ROAD_POLYGONS_FT.map((road) => (
          <polygon
            key={road.id}
            points={pointsToString(road.poly)}
            fill={isDark ? '#1c2536' : '#64748b'}
            stroke={isDark ? '#334155' : '#475569'}
            strokeWidth="0.9"
          />
        ))}

        {/* Green Open Space / Park */}
        <polygon
          points={pointsToString(PARK_POLYGON_FT)}
          fill={isDark ? '#0f3d2e' : '#6ee7b7'}
          stroke={isDark ? '#34d399' : '#059669'}
          strokeWidth="1.4"
        />
        <text
          x={116}
          y={-28}
          fill={isDark ? '#a7f3d0' : '#064e3b'}
          fontSize="7"
          fontWeight="700"
          textAnchor="middle"
        >
          {lang === 'or' ? 'ଉଦ୍ୟାନ' : 'PARK'}
        </text>

        {/* Existing House */}
        <polygon
          points={pointsToString(HOUSE_POLYGON_FT)}
          fill={isDark ? '#2d3748' : '#cbd5e1'}
          stroke={isDark ? '#94a3b8' : '#334155'}
          strokeWidth="1.2"
        />
        <text
          x={105}
          y={28}
          fill={isDark ? '#e2e8f0' : '#0f172a'}
          fontSize="6"
          fontWeight="700"
          textAnchor="middle"
        >
          HOUSE
        </text>

        {/* Road Labels */}
        <text x={-52} y={-150} fill={isDark ? '#fca5a5' : '#f8fafc'} fontSize="6.5" fontWeight="700" textAnchor="middle">
          25&apos; WIDE ROAD
        </text>
        <text x={55} y={-150} fill={isDark ? '#fca5a5' : '#f8fafc'} fontSize="6.5" fontWeight="700" textAnchor="middle">
          25&apos; WIDE ROAD
        </text>
        <text
          x={-91.5}
          y={10}
          fill={isDark ? '#fca5a5' : '#f8fafc'}
          fontSize="6.5"
          fontWeight="700"
          textAnchor="middle"
          transform="rotate(-90 -91.5 10)"
        >
          25&apos; WIDE ROAD
        </text>
        <text
          x={-16.5}
          y={10}
          fill={isDark ? '#fca5a5' : '#f8fafc'}
          fontSize="6.5"
          fontWeight="700"
          textAnchor="middle"
          transform="rotate(-90 -16.5 10)"
        >
          25&apos; WIDE ROAD
        </text>
        <text
          x={160}
          y={-15}
          fill={isDark ? '#93c5fd' : '#f8fafc'}
          fontSize="7"
          fontWeight="700"
          textAnchor="middle"
          transform="rotate(-82 160 -15)"
        >
          40&apos; WIDE ROAD
        </text>

        {/* Plots */}
        {PLOTS.map((plot) => {
          const live = inventoryMap[plot.plotNo];
          const status: PlotStatus = live?.status || plot.defaultStatus;
          const matchesFilter = statusFilter === 'all' || statusFilter === status;
          const isSelected = selectedPlotNo === plot.plotNo;
          const isHovered = hovered === plot.plotNo;

          let fill = isDark ? '#1e2c42' : '#cbd5e1';
          if (overlayEnabled) {
            fill = isDark ? STATUS_FILL_DARK[status] : STATUS_FILL_LIGHT[status];
          }
          const opacity = matchesFilter ? (isHovered || isSelected ? 1 : 0.9) : 0.2;

          return (
            <g
              key={plot.plotNo}
              onClick={() => onSelectPlot(plot)}
              onMouseEnter={() => setHovered(plot.plotNo)}
              onMouseLeave={() => setHovered(null)}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label={`Plot ${plot.plotNo} - ${STATUS_LABELS[status][lang]} - ${plot.areaSqFt} sq.ft.`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectPlot(plot);
                }
              }}
            >
              <polygon
                points={pointsToString(plot.polygonFt)}
                fill={fill}
                fillOpacity={opacity}
                stroke={
                  isSelected
                    ? '#f8fafc'
                    : isHovered
                    ? '#fef08a'
                    : plot.isScheduleRef
                    ? '#38bdf8'
                    : isDark
                    ? '#020617'
                    : '#1e293b'
                }
                strokeWidth={isSelected ? 2.4 : isHovered ? 1.8 : plot.isScheduleRef ? 1.4 : 0.9}
                strokeDasharray={plot.isScheduleRef ? '3 2' : undefined}
              />
              <text
                x={plot.centerFt[0]}
                y={plot.centerFt[1] + 2.5}
                fill="#ffffff"
                stroke="#020617"
                strokeWidth="2.4"
                paintOrder="stroke"
                fontSize={plot.plotNo.length > 2 ? '7' : '8.2'}
                fontWeight="700"
                textAnchor="middle"
                opacity={matchesFilter ? 1 : 0.35}
                style={{ pointerEvents: 'none' }}
              >
                {plot.plotNo}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
