import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { Table, TipCard } from '@/components/TipCard';
import { useAppState } from '@/state/hooks';
import { useCourse } from '@/state/selectors';
import { radius, space, TOUCH, useTheme } from '@/theme';
import { whenReady } from '@/state/whenReady';

function Fold({ title, children, testID }: { title: string; children: React.ReactNode; testID: string }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={[styles.fold, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={title}
        onPress={() => setOpen((o) => !o)}
        style={styles.foldHead}
      >
        <T bold style={{ flex: 1 }}>
          {title}
        </T>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={theme.muted} />
      </Pressable>
      {open && <View style={styles.foldBody}>{children}</View>}
    </View>
  );
}

function ReferenceScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const bundle = useCourse();
  const dialect = useAppState((s) => s.settings.dialect);

  const groups = useMemo(() => {
    const out = new Map<string, NonNullable<typeof bundle>['reference']>();
    for (const table of bundle?.reference ?? []) {
      if (!out.has(table.group)) out.set(table.group, []);
      out.get(table.group)!.push(table);
    }
    return [...out.entries()];
  }, [bundle]);

  if (!bundle) return null;
  const tips = Object.values(bundle.tips).filter((tip) => !tip.dialect || tip.dialect === dialect);
  const patterns = Object.values(bundle.patterns);

  return (
    <Screen testID="reference-screen" style={{ gap: space.lg }}>
      <View style={styles.head}>
        <Pressable testID="reference-back" accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" size={26} color={theme.text} />
        </Pressable>
        <T variant="title" accessibilityRole="header">
          {t('reference.title')}
        </T>
      </View>

      {groups.map(([group, tables]) => (
        <View key={group} style={{ gap: space.sm }}>
          <T variant="label" muted accessibilityRole="header">
            {group}
          </T>
          {tables.map((table) => (
            <Fold key={table.id} testID={`ref-${table.id}`} title={table.title}>
              {table.note && <T muted>{table.note}</T>}
              <Table head={table.head} rows={table.rows} />
            </Fold>
          ))}
        </View>
      ))}

      {patterns.length > 0 && (
        <View style={{ gap: space.sm }}>
          <T variant="label" muted accessibilityRole="header">
            {t('reference.dialects')}
          </T>
          <T muted>{t('reference.dialectsIntro')}</T>
          {patterns.map((p) => (
            <Fold key={p.id} testID={`ref-${p.id}`} title={p.title}>
              <T>{p.summary}</T>
              <Table
                head={[t('dialect.short.standard'), t('dialect.short.gheg'), t('reference.meaning')]}
                rows={p.examples.map((e) => [e.standard, e.gheg, e.en])}
              />
            </Fold>
          ))}
          {bundle.notes.map((n) => (
            <Fold key={n.id} testID={`ref-${n.id}`} title={n.title}>
              <T>{n.body}</T>
            </Fold>
          ))}
        </View>
      )}

      <View style={{ gap: space.sm }}>
        <T variant="label" muted accessibilityRole="header">
          {t('reference.tips')}
        </T>
        {tips.map((tip) => (
          <Fold key={tip.id} testID={`ref-${tip.id}`} title={tip.title}>
            <TipCard tip={{ ...tip, title: '' }} />
          </Fold>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  back: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center', marginLeft: -space.md },
  fold: { borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  foldHead: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: space.lg, gap: space.sm },
  foldBody: { paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.md },
});

export default whenReady(ReferenceScreen);
