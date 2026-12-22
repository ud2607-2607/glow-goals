import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';

import { useTheme } from '../theme/ThemeProvider';

type Props = {
  values: number[];
  labels: string[]; // one per bar; pass '' to hide a label
  height?: number;
};

// Simple themed bar chart: rounded accent bars on a soft baseline, value over the tallest bar.
export function BarChart({ values, labels, height = 160 }: Props) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);

  const labelSpace = 18;
  const topSpace = 16;
  const chartH = height - labelSpace - topSpace;
  const max = Math.max(1, ...values);
  const slot = values.length ? width / values.length : 0;
  const barW = Math.max(2, slot * 0.6);
  const maxIndex = values.indexOf(Math.max(...values));

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }}>
      {width > 0 && (
        <Svg width={width} height={height}>
          <Line x1={0} x2={width} y1={topSpace + chartH} y2={topSpace + chartH} stroke={colors.soft} strokeWidth={1} />
          {values.map((v, i) => {
            const h = v === 0 ? 0 : Math.max(3, (v / max) * chartH);
            const x = i * slot + (slot - barW) / 2;
            return (
              <Rect
                key={i}
                x={x}
                y={topSpace + chartH - h}
                width={barW}
                height={h}
                rx={Math.min(4, barW / 2)}
                fill={colors.accent}
              />
            );
          })}
          {max > 0 && values[maxIndex] > 0 && (
            <SvgText
              x={maxIndex * slot + slot / 2}
              y={topSpace + chartH - (values[maxIndex] / max) * chartH - 4}
              fontSize={11}
              fontWeight="600"
              fill={colors.ink}
              textAnchor="middle"
            >
              {values[maxIndex]}
            </SvgText>
          )}
          {labels.map((l, i) =>
            l ? (
              <SvgText key={i} x={i * slot + slot / 2} y={height - 4} fontSize={11} fill={colors.muted} textAnchor="middle">
                {l}
              </SvgText>
            ) : null,
          )}
        </Svg>
      )}
    </View>
  );
}
