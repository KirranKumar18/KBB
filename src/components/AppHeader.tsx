import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { layout } from '../theme/layout';

interface AppHeaderProps {
  title?: string;
  onProfilePress?: () => void;
  onClose?: () => void;
}

export default function AppHeader({
  title = 'KB Beverages',
  onProfilePress,
  onClose,
}: AppHeaderProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderBottomColor: colors.border,
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <View style={styles.content}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{title}</Text>
        {(onClose || onProfilePress) && (
          <Pressable
            style={styles.action}
            accessibilityRole="button"
            accessibilityLabel={onClose ? 'Close form' : 'Settings'}
            onPress={onClose ?? onProfilePress}
            android_ripple={{ color: colors.borderLight, borderless: true }}
          >
            <MaterialCommunityIcons name={onClose ? 'close' : 'account-circle-outline'} size={26} color={colors.primary} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderBottomWidth: 1,
    zIndex: 10,
  },
  content: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingStart: layout.gutter,
    paddingEnd: 8,
    gap: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    flexShrink: 1,
    paddingVertical: 8,
  },
  action: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    borderRadius: layout.touchTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
