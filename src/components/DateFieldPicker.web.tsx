import React from 'react';
import type { DateFieldPickerProps } from './DateFieldPicker';
import { useTheme } from '../theme/ThemeContext';

export default function DateFieldPicker({ value, onChange, onClose }: DateFieldPickerProps) {
  const { colors, isDark } = useTheme();
  const applyDate = (input: HTMLInputElement) => {
    if (input.value && input.validity.valid) onChange(input.value);
  };

  return (
    <input
      aria-label="Transaction date"
      type="date"
      defaultValue={value}
      onInput={(event) => applyDate(event.currentTarget)}
      onBlur={(event) => {
        applyDate(event.currentTarget);
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          applyDate(event.currentTarget);
          onClose();
        } else if (event.key === 'Escape') {
          onClose();
        }
      }}
      style={{
        minHeight: 42,
        padding: '0 12px',
        border: `1px solid ${colors.border}`,
        borderRadius: 10,
        backgroundColor: colors.card,
        color: colors.text,
        colorScheme: isDark ? 'dark' : 'light',
        font: 'inherit',
      }}
    />
  );
}
