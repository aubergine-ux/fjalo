import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';

export interface StreakWidgetProps {
  streak: number;
  todayXp: number;
  goalXp: number;
  labels: { streak: string; goal: string; done: string };
}

const FLAME = (color: string) =>
  `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="${color}" d="M12 2c1 3.2 4.6 5 5.8 8.6C19.400 14.800 16.800 21 12 21s-7.200-4.200-6.200-8.800c.5-2.100 2-3.400 2.800-5.200.7 1.400 1 2.300 1.900 3C10.300 7.200 10.800 4.400 12 2z"/></svg>`;

/** Home screen widget: current streak and progress towards today's goal. */
export function StreakWidget({ streak, todayXp, goalXp, labels }: StreakWidgetProps) {
  const done = todayXp >= goalXp;
  const ratio = Math.max(0.04, Math.min(1, goalXp ? todayXp / goalXp : 0));
  const barWidth = 200;
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={`${streak} ${labels.streak}. ${done ? labels.done : `${todayXp} / ${goalXp} XP`}`}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#55298C',
        borderRadius: 24,
        padding: 16,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 10 }}>
        <SvgWidget svg={FLAME(streak > 0 ? '#F2A541' : '#9C86BF')} style={{ width: 40, height: 40 }} />
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget text={String(streak)} style={{ fontSize: 34, fontWeight: '700', color: '#FFFFFF' }} />
          <TextWidget text={labels.streak} style={{ fontSize: 13, color: '#E3D5F7' }} />
        </FlexWidget>
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'column', flexGap: 6 }}>
        <FlexWidget style={{ width: barWidth, height: 10, borderRadius: 5, backgroundColor: '#3F1D6B' }}>
          <FlexWidget
            style={{ width: Math.round(barWidth * ratio), height: 10, borderRadius: 5, backgroundColor: done ? '#5AD6C3' : '#F2A541' }}
          />
        </FlexWidget>
        <TextWidget
          text={done ? labels.done : `${labels.goal}: ${todayXp} / ${goalXp} XP`}
          style={{ fontSize: 13, color: '#FFFFFF' }}
        />
      </FlexWidget>
    </FlexWidget>
  );
}
