import React from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function WebIcon({ color = 'currentColor', ...props }: React.ComponentProps<typeof MaterialCommunityIcons>) {
  return <MaterialCommunityIcons {...props} color={color} aria-hidden={true} />;
}
