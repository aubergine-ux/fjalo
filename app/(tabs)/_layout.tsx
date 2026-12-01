import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';
import { Platform, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SideNav, SidePanel } from '@/components/WideLayout';
import { useAppState } from '@/state/hooks';
import { WIDE, useTheme } from '@/theme';
import { whenReady } from '@/state/whenReady';

const ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  index: 'map',
  review: 'repeat',
  words: 'library',
  profile: 'person',
};

function TabsLayout() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const onboarded = useAppState((s) => s.settings.onboarded);
  const wide = width >= WIDE;

  if (!onboarded) return <Redirect href="/onboarding" />;

  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: theme.bg }}>
      <View style={{ flex: 1 }}>
        <Tabs
          tabBar={wide ? (props) => <SideNav {...props} icons={ICONS} /> : undefined}
          screenOptions={({ route }) => ({
            headerShown: false,
            tabBarPosition: wide ? 'left' : 'bottom',
            tabBarActiveTintColor: theme.primary,
            tabBarInactiveTintColor: theme.muted,
            tabBarStyle: {
              backgroundColor: theme.surface,
              borderTopColor: theme.border,
              // Browsers have no system inset below the bar, so give the labels room.
              ...(Platform.OS === 'web' && !wide ? { height: 64, paddingBottom: 8, paddingTop: 6 } : {}),
            },
            tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
            tabBarIcon: ({ color, size }) => <Ionicons name={ICONS[route.name] ?? 'ellipse'} size={size} color={color as string} />,
            sceneStyle: { backgroundColor: theme.bg },
          })}
        >
          <Tabs.Screen name="index" options={{ title: t('tabs.learn'), tabBarButtonTestID: 'tab-learn' }} />
          <Tabs.Screen name="review" options={{ title: t('tabs.review'), tabBarButtonTestID: 'tab-review' }} />
          <Tabs.Screen name="words" options={{ title: t('tabs.words'), tabBarButtonTestID: 'tab-words' }} />
          <Tabs.Screen name="profile" options={{ title: t('tabs.profile'), tabBarButtonTestID: 'tab-profile' }} />
        </Tabs>
      </View>
      {width >= 1200 && <SidePanel />}
    </View>
  );
}

export default whenReady(TabsLayout);
