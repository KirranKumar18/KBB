import React, { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import { CASE_PRODUCTS, getCaseProductConfig } from '../constants/cases';
import { heading, layout, subheading, useTheme } from '../theme';
import { formatCurrency } from '../utils/formatCurrency';
import { formatDate } from '../utils/dateHelpers';
import { calendarDays, useOverview } from './useOverview';

const strokes = ['#1368CD', '#008579', '#8952BC', '#CF6515'];

export default function SalesTrendScreen() {
  const { colors } = useTheme();
  const { state, sales, refresh } = useOverview('sales');
  const [width, setWidth] = useState(260);
  const [period, setPeriod] = useState<7 | 30>(7);
  const dates = calendarDays(period);
  const series = CASE_PRODUCTS.map((product, index) => {
    const rows = sales.filter(row => getCaseProductConfig(row.preform_name)?.key === product.key && dates.includes(row.date));
    const values = dates.map(date => rows.reduce((sum, row) =>
      sum + (row.date === date ? row.total / product.bottlesPerCase : 0), 0));
    return {
      name: product.volumeLabel, color: strokes[index], values,
      cases: values.reduce((sum, n) => sum + n, 0),
      revenue: rows.reduce((sum, row) => sum + row.revenue, 0),
    };
  });
  const max = Math.max(1, Math.ceil(Math.max(...series.flatMap(line => line.values))));
  const x = (index: number) => 4 + index * (width - 8) / (dates.length - 1);
  const y = (value: number) => 145 - 138 * value / max;
  const ink = { color: colors.text };
  const muted = { color: colors.textSecondary };
  return (
    <ScrollView contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={state === 'refreshing'} onRefresh={refresh} />}>
      {state === 'loading' ? <ActivityIndicator color={colors.primary} /> : state === 'error' ?
        <Text style={{ color: colors.error }}>Couldn’t load sales. Pull down to retry.</Text> :
        <>
          <View style={[styles.row, { marginBottom: 18 }]} accessibilityLabel="Sales period">
            {([7, 30] as const).map(days => <Pressable key={days} accessibilityRole="button" accessibilityState={{ selected: period === days }} onPress={() => setPeriod(days)} style={{ minHeight: 44, paddingHorizontal: 20, justifyContent: 'center', borderRadius: 10, backgroundColor: period === days ? colors.primary : colors.card }}><Text style={{ color: period === days ? '#FFF' : colors.text }}>{days === 7 ? '1 week' : '1 month'}</Text></Pressable>)}
          </View>
          <Text style={muted}>{period === 7 ? 'Sales this week' : 'Sales this month'} · Last {period} days</Text>
          <Text style={[styles.title, ink]}>{formatCurrency(series.reduce((sum, item) => sum + item.revenue, 0))}</Text>
          <View style={[styles.plot, { backgroundColor: colors.card }]}>
            <Text style={[styles.name, ink]}>Cases sold per day</Text>
            <Text style={muted}>{max.toLocaleString('en-IN')}</Text>
            <View onLayout={e => setWidth(e.nativeEvent.layout.width)} style={{ borderColor: colors.border, borderTopWidth: 1, borderBottomWidth: 1 }}>
              <Svg width={width} height={150}>
                {series.filter(item => item.cases > 0).map(item => (
                  <React.Fragment key={item.name}>
                    <Path d={item.values.map((n, i) => (i ? 'L' : 'M') + x(i) + ',' + y(n)).join(' ')}
                      stroke={item.color} strokeWidth={2} fill="none" />
                    {item.values.map((n, i) => n > 0 && <Circle key={i} cx={x(i)} cy={y(n)} r={3} fill={item.color} />)}
                  </React.Fragment>
                ))}
              </Svg>
            </View>
            <View style={styles.row}>
              {[0, Math.floor((period - 1) / 2), period - 1].map(i => <Text key={i} style={muted}>{formatDate(dates[i]).slice(0, -5)}</Text>)}
            </View>
          </View>
          {series.map(item => (
            <View key={item.name} style={[styles.row, styles.product, { borderColor: colors.border }]}>
              <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: item.color }} />
              <Text style={[styles.name, ink, { flexGrow: 1 }]}>{item.name}</Text>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.name, ink]}>{formatCurrency(item.revenue)}</Text>
                <Text style={muted}>{item.cases.toLocaleString('en-IN')} cases</Text>
              </View>
            </View>
          ))}
        </>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, width: '100%', maxWidth: layout.contentWidth, alignSelf: 'center' },
  title: { ...heading, fontSize: 30, marginTop: 4, marginBottom: 20 },
  plot: { padding: 16, borderRadius: 16, gap: 6, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 },
  product: { paddingVertical: 14, borderBottomWidth: 1 },
  name: { ...subheading, fontSize: 16 },
});
