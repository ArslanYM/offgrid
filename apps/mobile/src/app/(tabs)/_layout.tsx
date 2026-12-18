import { Tabs } from 'expo-router';
import { ChatIcon, LibraryIcon, ModelsIcon, SettingsIcon } from '@/components/icons';
import { select } from '@/lib/haptics';
import { color, fontFamily, hairline } from '@/theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenListeners={{ tabPress: select }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: color.accent,
        tabBarInactiveTintColor: color.textTertiary,
        tabBarStyle: {
          backgroundColor: color.background,
          borderTopColor: color.border,
          borderTopWidth: hairline,
          elevation: 0,
        },
        tabBarLabelStyle: { fontFamily: fontFamily.medium, fontSize: 11, letterSpacing: 0.1 },
        sceneStyle: { backgroundColor: color.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Chat', tabBarIcon: ({ color: c }) => <ChatIcon color={c} /> }} />
      <Tabs.Screen name="library" options={{ title: 'Library', tabBarIcon: ({ color: c }) => <LibraryIcon color={c} /> }} />
      <Tabs.Screen name="models" options={{ title: 'Models', tabBarIcon: ({ color: c }) => <ModelsIcon color={c} /> }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: ({ color: c }) => <SettingsIcon color={c} /> }} />
    </Tabs>
  );
}
