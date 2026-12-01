import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { readStreak, widgetProps } from './data';
import { StreakWidget } from './StreakWidget';

export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  if (props.widgetAction === 'WIDGET_DELETED') return;
  props.renderWidget(<StreakWidget {...widgetProps(await readStreak())} />);
}
