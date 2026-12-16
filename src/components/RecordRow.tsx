import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { subheading, useTheme } from '../theme';

type Props = {
  title: string;
  detail: string;
  value: string;
  caption?: string;
  onPress: () => void;
  onDelete?: () => void;
};

export default function RecordRow({ title, detail, value, caption, onPress, onDelete }: Props) {
  const { colors } = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: colors.card }]}>
      <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
        <View style={styles.copy}>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          <Text style={[styles.detail, { color: colors.textSecondary }]}>{detail}</Text>
        </View>
        <View style={{ flexShrink: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>{value}</Text>
          {!!caption && <Text style={[styles.detail, { color: colors.textSecondary }]}>{caption}</Text>}
        </View>
      </Pressable>
      {onDelete ? (
        <Pressable accessibilityRole="button" accessibilityLabel={'Delete ' + title} style={styles.delete} onPress={onDelete}>
          <Icon name="trash-can-outline" size={19} color={colors.textTertiary} />
        </Pressable>
      ) : <Icon name="chevron-right" size={20} color={colors.textTertiary} style={{ marginRight: 12 }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, marginBottom: 8 },
  row: { paddingVertical: 16, paddingLeft: 16, gap: 10, flex: 1, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  copy: { flexGrow: 1, flexShrink: 1, flexBasis: 112 },
  title: { ...subheading, fontSize: 15 },
  detail: { fontSize: 13, lineHeight: 19, marginTop: 4 },
  delete: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
