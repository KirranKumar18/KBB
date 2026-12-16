import React from 'react';
import { Platform } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { formatLocalDate, getToday } from '../utils/dateHelpers';

export interface DateFieldPickerProps {
  value: string;
  onChange: (value: string) => void;
  onClose: () => void;
}

export default function DateFieldPicker({ value, onChange, onClose }: DateFieldPickerProps) {
  return (
    <DateTimePicker
      value={new Date(`${value || getToday()}T00:00:00`)}
      mode="date"
      display={Platform.OS === 'ios' ? 'spinner' : 'default'}
      onChange={(event, date) => {
        if (event.type === 'set' && date) onChange(formatLocalDate(date));
        onClose();
      }}
    />
  );
}
