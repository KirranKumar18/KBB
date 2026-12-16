import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, type TextStyle, type StyleProp } from 'react-native';

type Props = { value: number; style?: StyleProp<TextStyle>; format?: (value: number) => string };

function Digit({ digit }: { digit: number }) {
  const previous = useRef(digit);
  const [offset, setOffset] = useState(digit);
  useEffect(() => {
    // The first render is the actual value. Only subsequent stock changes roll.
    if (previous.current === digit) return;
    previous.current = digit;
    setOffset(digit);
  }, [digit]);
  return <span style={{ display: 'inline-block', height: '1.35em', overflow: 'hidden', verticalAlign: 'bottom' }}>
    <span style={{ display: 'block', transform: `translateY(${-offset * 1.35}em)`, transition: 'transform 260ms cubic-bezier(0.23,1,0.32,1)' }}>
      {Array.from({ length: 10 }, (_, n) => <span key={n} style={{ display: 'block', height: '1.35em', lineHeight: '1.35em' }}>{n}</span>)}
    </span>
  </span>;
}

export default function AnimatedNumber({ value, style, format = number => number.toLocaleString('en-IN') }: Props) {
  const formatted = format(Number.isFinite(value) ? value : 0);
  const text = StyleSheet.flatten(style) ?? {};
  const css: React.CSSProperties = { fontVariantNumeric: 'tabular-nums', display: 'inline-flex', whiteSpace: 'nowrap', lineHeight: 1.35,
    color: text.color as string, fontSize: text.fontSize, fontWeight: text.fontWeight as React.CSSProperties['fontWeight'], fontFamily: text.fontFamily };
  const chars = Array.from(formatted);
  return <span className="kb-animated-number" role="text" aria-label={formatted} style={css}><span aria-hidden="true" style={{ display: 'inline-flex' }}>
    {chars.map((char, index) => /\d/.test(char) ? <Digit key={`digit-${chars.length - index}`} digit={Number(char)} /> : <span key={`mark-${chars.length - index}`}>{char}</span>)}
  </span></span>;
}
