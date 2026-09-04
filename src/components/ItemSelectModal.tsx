import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  TouchableWithoutFeedback,
  Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { RAW_MATERIALS, RawMaterialDefinition } from '../constants/rawMaterials';

interface ItemSelectProps {
  selectedMaterial: RawMaterialDefinition;
  onSelectMaterial: (material: RawMaterialDefinition) => void;
  label?: string;
}

export default function ItemSelectModal({
  selectedMaterial,
  onSelectMaterial,
  label = 'Raw Material Item',
}: ItemSelectProps) {
  const { colors } = useTheme();
  const [modalVisible, setModalVisible] = useState(false);

  const handleSelect = (item: RawMaterialDefinition) => {
    onSelectMaterial(item);
    setModalVisible(false);
  };

  return (
    <View style={styles.container}>
      {label ? (
        <Text style={[styles.fieldLabel, { color: colors.text }]}>{label}</Text>
      ) : null}

      {/* Select Dropdown Trigger */}
      <TouchableOpacity
        style={[
          styles.selectTrigger,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
          },
        ]}
        onPress={() => setModalVisible(true)}
        activeOpacity={0.75}
      >
        <View style={styles.triggerLeft}>
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: colors.primaryLight + '20' },
            ]}
          >
            <MaterialCommunityIcons
              name={selectedMaterial.icon as any}
              size={20}
              color={colors.primary}
            />
          </View>
          <View style={styles.triggerInfo}>
            <Text style={[styles.triggerText, { color: colors.text }]}>
              {selectedMaterial.name}
            </Text>
            <Text style={[styles.triggerSubtext, { color: colors.textSecondary }]}>
              {selectedMaterial.hasMultipleVarieties
                ? `${selectedMaterial.varieties.length} varieties • Unit: ${selectedMaterial.unit}`
                : `Single variety • Unit: ${selectedMaterial.unit}`}
            </Text>
          </View>
        </View>

        <View style={styles.triggerRight}>
          <View style={[styles.unitBadge, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
            <Text style={[styles.unitBadgeText, { color: colors.primary }]}>
              {selectedMaterial.unit}
            </Text>
          </View>
          <MaterialCommunityIcons
            name="chevron-down"
            size={20}
            color={colors.textSecondary}
          />
        </View>
      </TouchableOpacity>

      {/* Picker Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <TouchableWithoutFeedback onPress={() => setModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback onPress={() => {}}>
              <View
                style={[
                  styles.modalContent,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                  },
                ]}
              >
                {/* Modal Header */}
                <View style={[styles.modalHeader, { borderBottomColor: colors.borderLight }]}>
                  <View>
                    <Text style={[styles.modalTitle, { color: colors.text }]}>
                      Select Raw Material
                    </Text>
                    <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
                      Choose from the 7 tracked inventory items
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setModalVisible(false)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <MaterialCommunityIcons name="close" size={22} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>

                {/* Items List */}
                <ScrollView
                  style={styles.itemsList}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.itemsListContent}
                >
                  {RAW_MATERIALS.map((item) => {
                    const isSelected = item.id === selectedMaterial.id;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={[
                          styles.itemOption,
                          {
                            backgroundColor: isSelected
                              ? colors.primaryLight + '15'
                              : 'transparent',
                            borderColor: isSelected
                              ? colors.primary
                              : colors.borderLight,
                          },
                        ]}
                        onPress={() => handleSelect(item)}
                        activeOpacity={0.7}
                      >
                        <View
                          style={[
                            styles.optionIconCircle,
                            {
                              backgroundColor: isSelected
                                ? colors.primary
                                : colors.surfaceElevated,
                            },
                          ]}
                        >
                          <MaterialCommunityIcons
                            name={item.icon as any}
                            size={20}
                            color={isSelected ? '#FFFFFF' : colors.textSecondary}
                          />
                        </View>

                        <View style={styles.optionDetails}>
                          <View style={styles.optionTitleRow}>
                            <Text
                              style={[
                                styles.optionName,
                                {
                                  color: isSelected ? colors.primary : colors.text,
                                  fontWeight: isSelected ? '700' : '600',
                                },
                              ]}
                            >
                              {item.name}
                            </Text>
                            <View
                              style={[
                                styles.optionUnitTag,
                                {
                                  backgroundColor: isSelected
                                    ? colors.primary
                                    : colors.surfaceElevated,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.optionUnitText,
                                  { color: isSelected ? '#FFFFFF' : colors.textSecondary },
                                ]}
                              >
                                {item.unit}
                              </Text>
                            </View>
                          </View>

                          <Text
                            style={[styles.optionSub, { color: colors.textTertiary }]}
                            numberOfLines={1}
                          >
                            {item.hasMultipleVarieties
                              ? `Varieties: ${item.varieties.join(', ')}`
                              : 'Single standard variety'}
                          </Text>
                        </View>

                        {isSelected && (
                          <MaterialCommunityIcons
                            name="check-circle"
                            size={22}
                            color={colors.primary}
                            style={styles.checkIcon}
                          />
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 20,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  selectTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  triggerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  triggerInfo: {
    flex: 1,
  },
  triggerText: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  triggerSubtext: {
    fontSize: 12,
    marginTop: 2,
  },
  triggerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  unitBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    borderWidth: 1,
  },
  unitBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '80%',
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 10,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  modalSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  itemsList: {
    maxHeight: 400,
  },
  itemsListContent: {
    padding: 14,
    gap: 10,
  },
  itemOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  optionIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  optionDetails: {
    flex: 1,
    marginRight: 8,
  },
  optionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  optionName: {
    fontSize: 15,
  },
  optionUnitTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  optionUnitText: {
    fontSize: 11,
    fontWeight: '700',
  },
  optionSub: {
    fontSize: 12,
  },
  checkIcon: {
    marginLeft: 6,
  },
});
