/** What hangs on the string, drawn: the flags of Cairo's tentmakers, lanterns, or crescents and stars. */
import { memo } from 'react';
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from 'react-native-svg';
import type { DecorShape } from '../../domain/decor';
import { starsPath } from '../letters/covers';

const C = { red: '#b9322b', navy: '#1f3f7a', gold: '#e9b949', green: '#17795a', cream: '#f6e9cb', plum: '#7a2f5f' } as const;
const FLAG = 'M.5 0H39.5Q31 24 20 45Q9 24 .5 0Z';
const moon = (x: number, y: number, r: number) => `M${x + r * 0.55} ${y - r * 0.8}A${r} ${r} 0 1 0 ${x + r * 0.55} ${y + r * 0.8}A${r * 0.78} ${r * 0.78} 0 1 1 ${x + r * 0.55} ${y - r * 0.8}Z`;
/** The size everything that hangs is drawn in; its string is at the top, in the middle. */
export const HANG = { w: 40, h: 46 } as const;

function Flag({ k }: { k: number }) {
  const [ground, rim] = ([[C.red, C.gold], [C.navy, C.gold], [C.gold, C.cream], [C.green, C.gold], [C.cream, C.red], [C.plum, C.gold]] as const)[k % 6]!;
  return (
    <>
      <Path d={FLAG} fill={ground} />
      {k % 6 === 0 ? (
        <>
          <Path d={starsPath([[20, 15]], 5.5)} fill={C.gold} />
          <Path d={starsPath([[20, 15]], 2.6)} fill={C.red} />
        </>
      ) : k % 6 === 1 ? (
        <>
          <Path d={moon(20, 15, 7.5)} fill={C.gold} />
          <Path d={starsPath([[23.5, 15]], 1.7)} fill={C.cream} />
        </>
      ) : k % 6 === 2 ? (
        <Path d="M7 9H33M11 16.500H29M15.500 24H24.500" stroke={C.red} strokeWidth={3} />
      ) : k % 6 === 3 ? (
        <>
          <Path d="M20 5 27 15 20 25 13 15Z" fill={C.cream} />
          <Path d="M20 10 23.500 15 20 20 16.500 15Z" fill={C.red} />
        </>
      ) : k % 6 === 4 ? (
        <>
          <Path d={starsPath([[20, 15]], 5.5)} fill={C.navy} />
          <Circle cx={20} cy={15} r={2.6} fill={C.gold} />
          <Circle cx={8} cy={7} r={1.8} fill={C.red} />
          <Circle cx={32} cy={7} r={1.8} fill={C.red} />
          <Circle cx={20} cy={31} r={1.8} fill={C.red} />
        </>
      ) : (
        <G fill={C.gold}>
          <Circle cx={20} cy={15} r={3} />
          {[0, 60, 120, 180, 240, 300].map((a) => <Ellipse key={a} cx={20} cy={8.5} rx={2.2} ry={3.8} transform={`rotate(${a} 20 15)`} />)}
        </G>
      )}
      <Path d="M3.500 2H36.500Q29 23 20 40.500Q11 23 3.500 2Z" fill="none" stroke={rim} strokeWidth={1.1} opacity={0.85} />
    </>
  );
}

const PAIRS = [[C.green, C.navy], [C.red, C.plum], [C.navy, C.red], [C.plum, C.green]] as const;
/** A lantern of brass and coloured glass, 24 wide and 60 tall, hanging from 0. */
function LanternArt({ k }: { k: number }) {
  const [left, right] = PAIRS[k % PAIRS.length]!;
  return (
    <>
      <Path d="M12 0V7" stroke="#8a6a1c" strokeWidth={1.5} />
      <Circle cx={12} cy={9} r={3} fill="none" stroke={C.gold} strokeWidth={1.8} />
      <Path d="M7 18Q12 10 17 18Z" fill={C.gold} />
      <Path d="M3 24 6 18H18L21 24Z" fill={C.red} />
      <Path d="M3 24H21L24 36 21 48H3L0 36Z" fill="#ffd977" />
      <Path d="M3 24 0 36 3 48H8L6.500 36 8 24Z" fill={left} />
      <Path d="M21 24 24 36 21 48H16L17.500 36 16 24Z" fill={right} />
      <Path d="M8 24H16L17.500 36 16 48H8L6.500 36Z" fill="#fff0b8" />
      <Path d="M3 24H21L24 36 21 48H3L0 36ZM8 24 6.500 36 8 48M16 24 17.500 36 16 48M0 36H24" fill="none" stroke="#a87a17" strokeWidth={1.1} />
      <Path d="M2 48H22L19 54H5Z" fill={C.red} />
      <Path d="M12 54V60" stroke={C.gold} strokeWidth={2} />
    </>
  );
}

/** One thing of the string, `w` wide and `h` tall. */
export const Hanging = memo(function Hanging({ shape, k, w, h }: { shape: DecorShape; k: number; w: number; h: number }) {
  if (shape === 'lanterns') {
    return <Svg width={w} height={h} viewBox="-4 0 32 62"><LanternArt k={k} /></Svg>;
  }
  if (shape === 'stars') {
    const drop = k % 2 ? 7 : 12;
    return (
      <Svg width={w} height={h} viewBox={`0 0 ${HANG.w} ${HANG.h}`}>
        <Path d={`M20 0V${drop}`} stroke="#b08a35" strokeWidth={1.4} />
        {k % 2 ? <Path d={starsPath([[20, drop + 12]], 8.4)} fill={k % 4 === 1 ? C.gold : '#f4e3ac'} stroke="#a87a17" strokeWidth={0.8} /> : <Path d={moon(19, drop + 13, 13)} fill={k % 4 === 0 ? C.gold : '#f4e3ac'} stroke="#a87a17" strokeWidth={0.8} />}
      </Svg>
    );
  }
  return <Svg width={w} height={h} viewBox={`0 0 ${HANG.w} ${HANG.h}`}><Flag k={k} /></Svg>;
});

/** The lantern that is pressed, and those of the celebration. */
export const Lantern = memo(function Lantern({ h, k = 0 }: { h: number; k?: number }) {
  return <Svg width={(h * 26) / 61} height={h} viewBox="-1 0 26 61"><LanternArt k={k} /></Svg>;
});

/** The light around a lantern. */
export const LanternGlow = memo(function LanternGlow({ size, id }: { size: number; id: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 60 60">
      <Defs>
        <RadialGradient id={`glow-${id}`} cx="30" cy="30" r="30" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#ffd25e" stopOpacity={0.6} />
          <Stop offset="1" stopColor="#ffd25e" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={30} cy={30} r={30} fill={`url(#glow-${id})`} />
    </Svg>
  );
});
