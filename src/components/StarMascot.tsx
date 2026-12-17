import { View } from 'react-native';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';

import { starColors } from '../theme/themes';

// Glow level from 0 to 4, one step per 25% of tasks done:
// 0 = 0-24%, 1 = 25-49%, 2 = 50-74%, 3 = 75-99%, 4 = 100%.
export function glowLevel(done: number, total: number): 0 | 1 | 2 | 3 | 4 {
  if (total === 0) return 0;
  return Math.min(4, Math.floor((done / total) * 4)) as 0 | 1 | 2 | 3 | 4;
}

// SVG path for a 5-pointed star: 10 points alternating outer and inner radius.
function starPath(cx: number, cy: number, outer: number, inner: number) {
  const points: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5; // start pointing straight up
    points.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return `M${points.join(' L')} Z`;
}

// Small 4-point sparkle used when Star is fully shining.
function sparklePath(x: number, y: number, s: number) {
  return `M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s} Z`;
}

const STAR = starPath(100, 108, 64, 38);

// Glow rings behind the star: [radius, opacity]. Level N shows the first N rings.
// Centered on the star's visual middle (y=102) so the biggest ring fits the 200x200 box.
const RINGS: [number, number][] = [
  [76, 0.5],
  [86, 0.32],
  [96, 0.2],
];

type Props = {
  level: 0 | 1 | 2 | 3 | 4;
  size?: number;
};

// Star, Glow's mascot. Sleepy and gray at level 0, more glow rings at 1-3,
// fully shining with sparkles and a big smile at 4.
export function StarMascot({ level, size = 160 }: Props) {
  const awake = level > 0;
  const shining = level === 4;
  const ringCount = Math.min(level, 3);
  const ringBoost = shining ? 1.5 : 1; // rings get brighter at 100%

  return (
    <View accessible accessibilityLabel={`Star mascot, glow level ${level} of 4`}>
      <Svg width={size} height={size} viewBox="0 0 200 200">
        {/* Glow rings, largest first so smaller ones layer on top */}
        {RINGS.slice(0, ringCount)
          .reverse()
          .map(([r, opacity]) => (
            <Circle key={r} cx={100} cy={102} r={r} fill={starColors.glow} opacity={opacity * ringBoost} />
          ))}

        {/* Sparkles at 100% */}
        {shining && (
          <G fill={starColors.bodyEdge}>
            <Path d={sparklePath(28, 34, 10)} />
            <Path d={sparklePath(172, 40, 8)} />
            <Path d={sparklePath(22, 160, 7)} />
            <Path d={sparklePath(176, 166, 10)} />
          </G>
        )}

        {/* Body: drawn twice (thick edge stroke, then fill) so the points look rounded */}
        <Path
          d={STAR}
          fill={awake ? starColors.bodyEdge : starColors.sleepyEdge}
          stroke={awake ? starColors.bodyEdge : starColors.sleepyEdge}
          strokeWidth={18}
          strokeLinejoin="round"
        />
        <Path
          d={STAR}
          fill={awake ? starColors.body : starColors.sleepy}
          stroke={awake ? starColors.body : starColors.sleepy}
          strokeWidth={12}
          strokeLinejoin="round"
        />

        {/* Face */}
        <G stroke={starColors.face} strokeWidth={3.5} strokeLinecap="round" fill="none">
          {level === 0 && (
            <>
              {/* Closed, sleepy eyes and a small flat mouth */}
              <Path d="M78 106 Q85 111 92 106" />
              <Path d="M108 106 Q115 111 122 106" />
              <Path d="M96 124 L104 124" />
            </>
          )}
          {awake && !shining && (
            <>
              {/* Open eyes with a highlight, plus a smile */}
              <Circle cx={85} cy={105} r={5.5} fill={starColors.face} stroke="none" />
              <Circle cx={115} cy={105} r={5.5} fill={starColors.face} stroke="none" />
              <Circle cx={87} cy={103} r={1.8} fill={starColors.eyeShine} stroke="none" />
              <Circle cx={117} cy={103} r={1.8} fill={starColors.eyeShine} stroke="none" />
              <Path d="M90 119 Q100 129 110 119" />
            </>
          )}
          {shining && (
            <>
              {/* Happy ^ ^ eyes and a big open smile */}
              <Path d="M78 108 Q85 99 92 108" />
              <Path d="M108 108 Q115 99 122 108" />
              <Path d="M88 117 Q100 135 112 117 Z" fill={starColors.face} />
            </>
          )}
        </G>

        {/* Blush once awake */}
        {awake && (
          <G fill={starColors.blush} opacity={shining ? 0.7 : 0.45}>
            <Circle cx={74} cy={117} r={6} />
            <Circle cx={126} cy={117} r={6} />
          </G>
        )}

        {/* Zzz while asleep */}
        {level === 0 && (
          <SvgText x={146} y={58} fill={starColors.sleepyEdge} fontSize={22} fontWeight="bold">
            z z
          </SvgText>
        )}
      </Svg>
    </View>
  );
}
