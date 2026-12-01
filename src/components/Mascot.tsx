import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

export type Mood = 'happy' | 'cheer' | 'thinking' | 'oops' | 'sleepy';

const FUR = '#D9A066';
const FUR_DARK = '#5B3A29';
const CREAM = '#FFF1D6';
const SCARF = '#6C3BAA';
const SCARF_LIGHT = '#B693EC';

/**
 * Kami, a young chamois. Chamois live in the Tatras and in the Albanian Alps,
 * so Kami is at home in both courses.
 */
export function Mascot({ size = 120, mood = 'happy', label }: { size?: number; mood?: Mood; label?: string }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      accessible={!!label}
      accessibilityRole={label ? 'image' : undefined}
      accessibilityLabel={label}
    >
      {/* horns */}
      <Path d="M47 36 C43 20 45 9 55 6 C50 13 51 24 55 35 Z" fill={FUR_DARK} />
      <Path d="M73 36 C77 20 75 9 65 6 C70 13 69 24 65 35 Z" fill={FUR_DARK} />
      {/* ears */}
      <G transform={mood === 'oops' ? 'rotate(-18 28 52)' : undefined}>
        <Ellipse cx="25" cy="50" rx="13" ry="7" fill={FUR} transform="rotate(-28 25 50)" />
        <Ellipse cx="26" cy="50" rx="7" ry="3.5" fill={CREAM} transform="rotate(-28 26 50)" />
      </G>
      <G transform={mood === 'oops' ? 'rotate(18 92 52)' : undefined}>
        <Ellipse cx="95" cy="50" rx="13" ry="7" fill={FUR} transform="rotate(28 95 50)" />
        <Ellipse cx="94" cy="50" rx="7" ry="3.5" fill={CREAM} transform="rotate(28 94 50)" />
      </G>
      {/* head */}
      <Path d="M60 28 C84 28 94 46 92 66 C90 88 76 102 60 102 C44 102 30 88 28 66 C26 46 36 28 60 28 Z" fill={FUR} />
      {/* face */}
      <Path d="M60 44 C72 44 80 58 79 72 C78 88 70 97 60 97 C50 97 42 88 41 72 C40 58 48 44 60 44 Z" fill={CREAM} />
      {/* cheek stripes */}
      <Path d="M40 54 C44 60 46 70 48 80 C43 74 39 65 38 57 Z" fill={FUR_DARK} />
      <Path d="M80 54 C76 60 74 70 72 80 C77 74 81 65 82 57 Z" fill={FUR_DARK} />
      {/* eyes */}
      {mood === 'happy' && (
        <>
          <Circle cx="48" cy="62" r="4.5" fill={FUR_DARK} />
          <Circle cx="72" cy="62" r="4.5" fill={FUR_DARK} />
          <Circle cx="49.5" cy="60.5" r="1.4" fill="#FFFFFF" />
          <Circle cx="73.5" cy="60.5" r="1.4" fill="#FFFFFF" />
        </>
      )}
      {mood === 'cheer' && (
        <>
          <Path d="M43 63 Q48 56 53 63" stroke={FUR_DARK} strokeWidth="3" fill="none" strokeLinecap="round" />
          <Path d="M67 63 Q72 56 77 63" stroke={FUR_DARK} strokeWidth="3" fill="none" strokeLinecap="round" />
        </>
      )}
      {mood === 'thinking' && (
        <>
          <Circle cx="49" cy="61" r="4.5" fill={FUR_DARK} />
          <Circle cx="73" cy="61" r="4.5" fill={FUR_DARK} />
          <Circle cx="50.5" cy="59" r="1.4" fill="#FFFFFF" />
          <Circle cx="74.5" cy="59" r="1.4" fill="#FFFFFF" />
          <Path d="M66 52 Q72 49 78 53" stroke={FUR_DARK} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </>
      )}
      {mood === 'oops' && (
        <>
          <Circle cx="48" cy="63" r="4" fill={FUR_DARK} />
          <Circle cx="72" cy="63" r="4" fill={FUR_DARK} />
          <Path d="M42 55 Q48 53 53 57" stroke={FUR_DARK} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <Path d="M78 55 Q72 53 67 57" stroke={FUR_DARK} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </>
      )}
      {mood === 'sleepy' && (
        <>
          <Path d="M43 62 Q48 66 53 62" stroke={FUR_DARK} strokeWidth="3" fill="none" strokeLinecap="round" />
          <Path d="M67 62 Q72 66 77 62" stroke={FUR_DARK} strokeWidth="3" fill="none" strokeLinecap="round" />
        </>
      )}
      {/* nose and mouth */}
      <Path d="M54 77 Q60 74 66 77 Q64 83 60 84 Q56 83 54 77 Z" fill={FUR_DARK} />
      {mood === 'cheer' ? (
        <Path d="M52 87 Q60 97 68 87 Z" fill={FUR_DARK} />
      ) : mood === 'oops' ? (
        <Path d="M54 91 Q60 87 66 91" stroke={FUR_DARK} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      ) : (
        <Path d="M53 88 Q60 94 67 88" stroke={FUR_DARK} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      )}
      {/* scarf */}
      <Path d="M36 96 C48 106 72 106 84 96 C86 101 84 108 80 111 C68 117 52 117 40 111 C36 108 34 101 36 96 Z" fill={SCARF} />
      <Path d="M70 108 L78 108 L80 119 L71 117 Z" fill={SCARF_LIGHT} />
    </Svg>
  );
}
