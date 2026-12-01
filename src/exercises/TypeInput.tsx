import { useRef, useState, type ElementRef } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { KeyRow } from '../components/KeyRow';
import { applyDiacriticShortcuts } from '../engine/shortcuts';
import { useAppState } from '../state/hooks';
import { font, radius, space, useTheme } from '../theme';

/** Only the browser rewrites text as you type (diacritic shortcuts), so only there React owns the field's value. */
const CONTROLLED = Platform.OS === 'web';

interface Props {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  /** Special letters of the language being typed. Empty when the answer is in English. */
  keys: string[];
  lang: 'sq' | 'sk' | 'en';
  placeholder?: string;
  compact?: boolean;
  autoFocus?: boolean;
}

export function TypeInput({ value, onChange, onSubmit, disabled, keys, lang, placeholder, compact, autoFocus }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const input = useRef<ElementRef<typeof TextInput>>(null);
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const mode = useAppState((s) => s.settings.diacriticInput);

  const insert = (char: string) => {
    const start = Math.min(selection.start, value.length);
    const end = Math.min(selection.end, value.length);
    const next = value.slice(0, start) + char + value.slice(end);
    onChange(next);
    if (!CONTROLLED) input.current?.setNativeProps({ text: next });
    const caret = start + char.length;
    setSelection({ start: caret, end: caret });
    input.current?.focus();
  };

  const change = (text: string) => {
    onChange(lang === 'en' || !CONTROLLED ? text : applyDiacriticShortcuts(text, value, lang, mode));
  };

  return (
    <View style={styles.wrap}>
      <TextInput
        ref={input}
        testID="answer-input"
        accessibilityLabel={placeholder ?? t('exercise.typeAnswer')}
        // On phones the field keeps its own text, which stays reliable even when a slow device lags behind fast typing.
        {...(CONTROLLED ? { value } : { defaultValue: value })}
        onChangeText={change}
        onSelectionChange={(e) => setSelection(e.nativeEvent.selection)}
        onSubmitEditing={onSubmit}
        editable={!disabled}
        autoFocus={autoFocus}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        autoComplete="off"
        submitBehavior="blurAndSubmit"
        returnKeyType="done"
        multiline={!compact}
        placeholder={placeholder ?? t('exercise.typeAnswer')}
        placeholderTextColor={theme.muted}
        style={[
          styles.input,
          compact && styles.compact,
          { color: theme.text, backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      />
      {!disabled && <KeyRow keys={keys} onKey={insert} />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs },
  input: {
    minHeight: 120,
    borderWidth: 1.5,
    borderRadius: radius.lg,
    padding: space.lg,
    fontSize: font.large,
    textAlignVertical: 'top',
  },
  compact: { minHeight: 56, textAlignVertical: 'center' },
});
