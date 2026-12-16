import React, { useEffect } from 'react';
import { StyleSheet, Text, type TextStyle, type StyleProp, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

export type AnimatedNumberProps = {
  value: number;
  style?: StyleProp<TextStyle>;
  format?: (value: number) => string;
};

function Digit({ digit, height, textStyle }: { digit: number; height: number; textStyle: TextStyle }) {
  const position = useSharedValue(digit);
  useEffect(() => {
    position.set(withTiming(digit, { duration: 260, easing: Easing.bezier(0.23, 1, 0.32, 1), reduceMotion: ReduceMotion.System }));
  }, [digit, position]);
  const rail = useAnimatedStyle(() => ({ transform: [{ translateY: -position.get() * height }] }));
  return <View style={{ height, overflow: 'hidden' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Text style={[textStyle, { opacity: 0 }]}>0</Text>
    <Animated.View style={[{ position: 'absolute', top: 0, left: 0, right: 0 }, rail]}>
      {Array.from({ length: 10 }, (_, number) => <Text key={number} style={textStyle}>{number}</Text>)}
    </Animated.View>
  </View>;
}

export default function AnimatedNumber({ value, style, format = number => number.toLocaleString('en-IN') }: AnimatedNumberProps) {
  const flattened = StyleSheet.flatten(style) ?? {};
  const height = flattened.lineHeight ?? Math.ceil((flattened.fontSize ?? 24) * 1.35);
  const textStyle: TextStyle = { ...flattened, lineHeight: height, fontVariant: ['tabular-nums'], includeFontPadding: false, margin: 0, padding: 0 };
  const formatted = format(Number.isFinite(value) ? value : 0);
  const characters = Array.from(formatted);
  return <View accessible accessibilityLabel={formatted} style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1 }}>
    {characters.map((char, index) => /\d/.test(char)
      ? <Digit key={`digit-${characters.length - index}`} digit={Number(char)} height={height} textStyle={textStyle} />
      : <Text key={`mark-${characters.length - index}`} style={textStyle}>{char}</Text>)}
  </View>;
}
