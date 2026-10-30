import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type TabIconName = 'calendar' | 'orders' | 'assortment' | 'shopping' | 'more';

/** Tab bar icons from the design (24×24, 1.8 stroke). */
export function TabIcon({ name, color, size = 22 }: { name: TabIconName; color: string; size?: number }) {
  const stroke = {
    fill: 'none',
    stroke: color,
    strokeWidth: 1.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'calendar' && (
        <>
          <Rect x={3.5} y={5} width={17} height={15} rx={3} {...stroke} />
          <Path d="M8 3v4M16 3v4M3.5 10h17" {...stroke} />
        </>
      )}
      {name === 'orders' && (
        <>
          <Path d="M7 3.5h10a2 2 0 0 1 2 2V21l-3-2-2 2-2-2-2 2-2-2-3 2V5.5a2 2 0 0 1 2-2z" {...stroke} />
          <Path d="M9 9h6M9 13h6" {...stroke} />
        </>
      )}
      {name === 'assortment' && (
        <>
          <Rect x={3.5} y={3.5} width={7} height={7} rx={2} {...stroke} />
          <Rect x={13.5} y={3.5} width={7} height={7} rx={2} {...stroke} />
          <Rect x={3.5} y={13.5} width={7} height={7} rx={2} {...stroke} />
          <Rect x={13.5} y={13.5} width={7} height={7} rx={2} {...stroke} />
        </>
      )}
      {name === 'shopping' && (
        <>
          <Path d="M3 4h2.5l2 11h10l2-8H7" {...stroke} />
          <Circle cx={9} cy={19.5} r={1.3} {...stroke} />
          <Circle cx={17} cy={19.5} r={1.3} {...stroke} />
        </>
      )}
      {name === 'more' && (
        <>
          <Circle cx={5.5} cy={12} r={1.4} fill={color} />
          <Circle cx={12} cy={12} r={1.4} fill={color} />
          <Circle cx={18.5} cy={12} r={1.4} fill={color} />
        </>
      )}
    </Svg>
  );
}
