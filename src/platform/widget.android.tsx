import { requestWidgetUpdate } from 'react-native-android-widget';
import { widgetProps } from '../../widgets/data';
import { StreakWidget } from '../../widgets/StreakWidget';
import { store } from '../state/store';

/** Redraws the home screen widget after the streak or daily progress changed. */
export function updateWidget(): void {
  requestWidgetUpdate({
    widgetName: 'Streak',
    renderWidget: () => <StreakWidget {...widgetProps(store.getState().streak)} />,
  }).catch(() => {});
}
