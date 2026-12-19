import { Platform } from 'react-native';

/**
 * Space to leave above the content of a modal screen. On iOS a modal is a
 * sheet that already starts below the status bar; on Android it fills the
 * screen and has to clear the status bar itself.
 */
export function modalTopInset(safeAreaTop: number): number {
  return Platform.OS === 'ios' ? 0 : safeAreaTop;
}
