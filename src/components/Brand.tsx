import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { heading, useTheme } from '../theme';

export default function Brand() {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <Svg width={26} height={32} viewBox="0 0 34 40">
        <Path d="M17 0C13 7 1 17 1 24a16 16 0 0 0 32 0C33 17 21 7 17 0Z" fill="#187165" />
        <Path d="M1 24Q8 18 17 24T33 24A16 16 0 0 1 1 24" fill="#97DAB8" />
        <Path d="M5 20Q10 17 17 21T30 21" fill="none" stroke="white" strokeWidth={2.5} strokeLinecap="round" />
      </Svg>
      <Text style={{ ...heading, fontSize: 19, flexShrink: 1, color: colors.text }}>KB Beverages</Text>
    </View>
  );
}
