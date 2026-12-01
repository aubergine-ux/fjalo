import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { T } from '@/components/Text';
import { hasAudio } from '@/content';
import type { Word } from '@/content/types';
import { cardKey, formOf } from '@/engine/resolve';
import { strength } from '@/engine/srs';
import { normalize, stripDiacritics } from '@/engine/text';
import { playItem } from '@/platform/audio';
import { useAppState } from '@/state/hooks';
import { useCourse } from '@/state/selectors';
import { CONTENT_WIDTH, font, radius, space, useTheme } from '@/theme';

type Sort = 'weakest' | 'az' | 'recent';

function Bars({ level, label }: { level: number; label: string }) {
  const theme = useTheme();
  const color = level <= 1 ? theme.wrong : level === 2 ? theme.accent : theme.correct;
  return (
    <View accessible accessibilityLabel={label} style={styles.bars}>
      {[1, 2, 3, 4].map((i) => (
        <View key={i} style={[styles.bar, { height: 6 + i * 4, backgroundColor: i <= level ? color : theme.border }]} />
      ))}
    </View>
  );
}

interface Row {
  word: Word;
  text: string;
  audio: string;
  level: 0 | 1 | 2 | 3 | 4;
  last: number;
  due: number;
}

export default function WordsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const bundle = useCourse();
  const cards = useAppState((s) => s.cards);
  const dialect = useAppState((s) => s.settings.dialect);
  const showBoth = useAppState((s) => s.settings.showBothDialects);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('weakest');

  const rows = useMemo(() => {
    if (!bundle) return [];
    const now = Date.now();
    const out: Row[] = [];
    for (const word of Object.values(bundle.words)) {
      const card = cards[cardKey(word, dialect)];
      if (!card || card.reps === 0) continue;
      const form = formOf(word, dialect);
      out.push({ word, text: form.text, audio: form.audio, level: strength(card, now), last: card.lastReview ?? 0, due: card.due });
    }
    const q = stripDiacritics(normalize(query));
    const filtered = q
      ? out.filter((r) => stripDiacritics(normalize(r.text)).includes(q) || r.word.en.some((e) => e.toLowerCase().includes(q)))
      : out;
    if (sort === 'az') filtered.sort((a, b) => a.text.localeCompare(b.text, bundle.id));
    else if (sort === 'recent') filtered.sort((a, b) => b.last - a.last);
    else filtered.sort((a, b) => a.level - b.level || a.due - b.due);
    return filtered;
  }, [bundle, cards, dialect, query, sort]);

  const total = bundle ? Object.keys(bundle.words).length : 0;
  const learned = useMemo(
    () => (bundle ? Object.values(bundle.words).filter((w) => (cards[cardKey(w, dialect)]?.reps ?? 0) > 0).length : 0),
    [bundle, cards, dialect],
  );

  return (
    <View testID="words-screen" style={[styles.root, { backgroundColor: theme.bg, paddingTop: insets.top + space.lg }]}>
      <View style={styles.column}>
        <T variant="title" accessibilityRole="header">
          {t('words.title')}
        </T>
        <T muted>{t('words.learned', { learned, total })}</T>
        <TextInput
          testID="words-search"
          accessibilityLabel={t('words.search')}
          placeholder={t('words.search')}
          placeholderTextColor={theme.muted}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
          style={[styles.search, { color: theme.text, backgroundColor: theme.surface, borderColor: theme.border }]}
        />
        <View style={styles.sorts} accessibilityRole="radiogroup">
          {(['weakest', 'recent', 'az'] as Sort[]).map((s) => (
            <Pressable
              key={s}
              testID={`sort-${s}`}
              accessibilityRole="radio"
              accessibilityState={{ selected: sort === s }}
              onPress={() => setSort(s)}
              style={[styles.sort, { backgroundColor: sort === s ? theme.primarySoft : 'transparent', borderColor: sort === s ? theme.primary : theme.border }]}
            >
              <T variant="small" bold color={sort === s ? theme.primary : theme.muted}>
                {t(`words.sort.${s}`)}
              </T>
            </Pressable>
          ))}
        </View>
      </View>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.word.id}
        initialNumToRender={14}
        windowSize={7}
        removeClippedSubviews
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + space.xl }]}
        ListEmptyComponent={
          <T muted center style={{ marginTop: space.xxl }}>
            {learned === 0 ? t('words.empty') : t('words.noMatch')}
          </T>
        }
        renderItem={({ item }) => {
          const playable = hasAudio(item.audio);
          const other = showBoth ? formOf(item.word, dialect).otherText : undefined;
          return (
            <Pressable
              testID={`word-${item.word.id}`}
              accessibilityRole="button"
              accessibilityLabel={`${item.text}, ${item.word.en[0]}`}
              accessibilityHint={playable ? t('audio.play') : undefined}
              onPress={() => playable && playItem(item.audio)}
              style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.border }]}
            >
              <Ionicons name={playable ? 'volume-medium' : 'volume-mute'} size={20} color={playable ? theme.primary : theme.locked} />
              <View style={{ flex: 1 }}>
                <T variant="large" bold>
                  {item.text}
                </T>
                {other && (
                  <T variant="small" muted>
                    {t(`dialect.otherForm.${dialect}`)}: {other}
                  </T>
                )}
                <T muted>{item.word.en.join(', ')}</T>
              </View>
              <Bars level={item.level} label={t(`words.strength.${item.level}`)} />
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  column: { width: '100%', maxWidth: CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: space.lg, gap: space.sm },
  search: { minHeight: 48, borderWidth: 1.5, borderRadius: radius.lg, paddingHorizontal: space.lg, fontSize: font.body, marginTop: space.sm },
  sorts: { flexDirection: 'row', gap: space.sm, marginBottom: space.sm },
  sort: { minHeight: 36, justifyContent: 'center', borderWidth: 1.5, borderRadius: radius.pill, paddingHorizontal: space.md },
  list: { width: '100%', maxWidth: CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: space.lg, gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1, borderRadius: radius.lg, padding: space.md, minHeight: 64 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  bar: { width: 6, borderRadius: 2 },
});
