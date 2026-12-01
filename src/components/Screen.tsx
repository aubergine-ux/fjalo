import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CONTENT_WIDTH, space, useTheme } from '../theme';

interface Props {
  children: ReactNode;
  scroll?: boolean;
  /** Skip the top inset when a navigation header already covers it. */
  noTop?: boolean;
  style?: StyleProp<ViewStyle>;
  footer?: ReactNode;
  testID?: string;
}

/** Page container: safe areas, background colour and a centred column on wide screens. */
export function Screen({ children, scroll = true, noTop, style, footer, testID }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const padding = {
    paddingTop: (noTop ? 0 : insets.top) + space.lg,
    paddingBottom: (footer ? 0 : insets.bottom) + space.xl,
    paddingLeft: insets.left + space.lg,
    paddingRight: insets.right + space.lg,
  };
  return (
    <View testID={testID} style={[styles.root, { backgroundColor: theme.bg }]}>
      {scroll ? (
        <ScrollView contentContainerStyle={[padding, styles.grow]} keyboardShouldPersistTaps="handled">
          <View style={[styles.column, style]}>{children}</View>
        </ScrollView>
      ) : (
        <View style={[styles.flex, padding]}>
          <View style={[styles.column, styles.flex, style]}>{children}</View>
        </View>
      )}
      {footer && (
        <View style={{ paddingBottom: insets.bottom + space.lg, paddingHorizontal: space.lg, paddingTop: space.sm }}>
          <View style={styles.column}>{footer}</View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  grow: { flexGrow: 1 },
  column: { width: '100%', maxWidth: CONTENT_WIDTH, alignSelf: 'center' },
});
