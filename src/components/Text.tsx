import { Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { font, useTheme } from '../theme';

type Variant = 'body' | 'small' | 'large' | 'title' | 'hero' | 'label';

const sizes: Record<Variant, TextStyle> = {
  small: { fontSize: font.small, lineHeight: 18 },
  body: { fontSize: font.body, lineHeight: 23 },
  large: { fontSize: font.large, lineHeight: 26 },
  title: { fontSize: font.title, lineHeight: 30, fontWeight: '700' },
  hero: { fontSize: font.hero, lineHeight: 38, fontWeight: '800' },
  label: { fontSize: font.small, lineHeight: 18, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
};

export interface TProps extends TextProps {
  variant?: Variant;
  color?: string;
  muted?: boolean;
  bold?: boolean;
  center?: boolean;
}

/** App text. Follows the system font size, capped so layouts stay usable at the largest settings. */
export function T({ variant = 'body', color, muted, bold, center, style, ...rest }: TProps) {
  const theme = useTheme();
  return (
    <RNText
      maxFontSizeMultiplier={1.8}
      {...rest}
      style={[
        sizes[variant],
        { color: color ?? (muted ? theme.muted : theme.text) },
        bold && { fontWeight: '700' },
        center && { textAlign: 'center' },
        style,
      ]}
    />
  );
}

/**
 * Renders text with highlighted endings. Authors mark them with braces: "emr{i}".
 * The highlight is bold and underlined as well as coloured, so it does not rely on colour alone.
 */
export function RichText({ text, ...rest }: TProps & { text: string }) {
  const theme = useTheme();
  const parts = text.split(/(\{[^}]*\})/g).filter(Boolean);
  return (
    <T {...rest}>
      {parts.map((part, i) =>
        part.startsWith('{') ? (
          <RNText key={i} style={{ color: theme.ending, fontWeight: '800', textDecorationLine: 'underline' }}>
            {part.slice(1, -1)}
          </RNText>
        ) : (
          part
        ),
      )}
    </T>
  );
}

export function plainText(text: string): string {
  return text.replace(/[{}]/g, '');
}
