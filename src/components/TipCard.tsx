import { StyleSheet, View } from 'react-native';
import type { GrammarTip, TipBlock } from '../content/types';
import { radius, space, useTheme } from '../theme';
import { RichText, T } from './Text';

function Block({ block }: { block: TipBlock }) {
  const theme = useTheme();
  if ('p' in block) return <RichText text={block.p} />;
  if ('example' in block) {
    return (
      <View style={[styles.example, { backgroundColor: theme.surfaceAlt, borderLeftColor: theme.primary }]}>
        <RichText variant="large" text={block.example} />
        <T muted>{block.en}</T>
      </View>
    );
  }
  return <Table head={block.table.head} rows={block.table.rows} />;
}

export function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  const theme = useTheme();
  return (
    <View style={[styles.table, { borderColor: theme.border }]} accessibilityRole="none">
      <View style={[styles.row, { backgroundColor: theme.surfaceAlt }]}>
        {head.map((h, i) => (
          <T key={i} variant="small" bold muted style={styles.cell}>
            {h}
          </T>
        ))}
      </View>
      {rows.map((row, r) => (
        <View
          key={r}
          accessible
          accessibilityLabel={row.map((c, i) => `${head[i]}: ${c.replace(/[{}]/g, '')}`).join(', ')}
          style={[styles.row, { borderTopWidth: 1, borderTopColor: theme.border }]}
        >
          {row.map((c, i) => (
            <RichText key={i} text={c} style={styles.cell} />
          ))}
        </View>
      ))}
    </View>
  );
}

export function TipCard({ tip }: { tip: GrammarTip }) {
  return (
    <View style={styles.card} testID="tip-card">
      {!!tip.title && (
        <T variant="title" accessibilityRole="header">
          {tip.title}
        </T>
      )}
      {tip.blocks.map((b, i) => (
        <Block key={i} block={b} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.lg },
  example: { borderLeftWidth: 4, borderRadius: radius.sm, padding: space.md, gap: 2 },
  table: { borderWidth: 1, borderRadius: radius.md, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  cell: { flex: 1, paddingHorizontal: space.sm, paddingVertical: space.sm },
});
