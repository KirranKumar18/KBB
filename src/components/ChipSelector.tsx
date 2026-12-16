import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { PreformType } from '../types';
import { layout } from '../theme/layout';

interface ChipSelectorProps {
  items: PreformType[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  label?: string;
  allowDeselect?: boolean;
}

export default function ChipSelector({
  items,
  selectedId,
  onSelect,
  label,
  allowDeselect = false,
}: ChipSelectorProps) {
  const { colors } = useTheme();

  const handlePress = (id: number) => {
    if (allowDeselect && selectedId === id) {
      onSelect(0);
    } else {
      onSelect(id);
    }
  };

  return (
    <View style={styles.container}>
      {label && (
        <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.chipRow}>
        {items.map((item) => {
          const isSelected = selectedId === item.id;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              android_ripple={{ color: colors.border }}
              style={[
                styles.chip,
                {
                  backgroundColor: isSelected ? colors.primary : colors.surfaceElevated,
                  borderColor: isSelected ? colors.primary : colors.border,
                },
              ]}
              onPress={() => handlePress(item.id)}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: isSelected ? '#FFFFFF' : colors.text },
                ]}
              >
                {item.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: layout.controlRadius,
    minHeight: layout.touchTarget,
    overflow: 'hidden',
    borderWidth: 1,
    minWidth: 70,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
});
