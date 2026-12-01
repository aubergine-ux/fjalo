import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { TipCard } from '@/components/TipCard';
import { useCourse } from '@/state/selectors';
import { whenReady } from '@/state/whenReady';

function TipScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const tip = useCourse()?.tips[id];
  if (!tip) return null;
  return (
    <Screen testID="tip-screen" footer={<Button testID="tip-close" label={t('common.gotIt')} onPress={() => router.back()} />}>
      <TipCard tip={tip} />
    </Screen>
  );
}

export default whenReady(TipScreen);
