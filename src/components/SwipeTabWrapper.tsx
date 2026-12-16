import React, { useRef } from 'react';
import { View, PanResponder, Platform, StyleSheet } from 'react-native';

interface SwipeTabWrapperProps {
  children: React.ReactNode;
  currentTab?: string;
  navigation?: any;
}

export default function SwipeTabWrapper({
  children,
  currentTab,
  navigation,
}: SwipeTabWrapperProps) {
  const latestRef = useRef({ currentTab, navigation });
  latestRef.current = { currentTab, navigation };

  const isNavigating = useRef(false);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onStartShouldSetPanResponderCapture: () => false,

      // Engage on clear horizontal swipe or flick
      onMoveShouldSetPanResponder: (_, gestureState) => {
        if (Platform.OS === 'android') return false;
        const { dx, dy, vx } = gestureState;
        const isHorizontal = Math.abs(dx) > Math.abs(dy) * 1.5;
        const hasDistance = Math.abs(dx) > 25;
        const hasFlick = Math.abs(vx) > 0.3;
        return isHorizontal && (hasDistance || hasFlick);
      },

      onMoveShouldSetPanResponderCapture: () => false,
      onPanResponderTerminationRequest: () => true,

      onPanResponderRelease: (_, gestureState) => {
        if (isNavigating.current) return;

        const { dx, dy, vx } = gestureState;
        const { currentTab: activeTab, navigation: nav } = latestRef.current;
        if (!activeTab || !nav) return;

        // Ensure movement was predominantly horizontal
        if (Math.abs(dx) <= Math.abs(dy) * 1.3) {
          return;
        }

        const SWIPE_THRESHOLD = 30;
        const VELOCITY_THRESHOLD = 0.25;

        // Obtain tab routes from parent tab navigator
        const parentNav = nav?.getParent?.() || nav;
        const state = parentNav?.getState?.();
        const routeNames: string[] = state?.routeNames || [];

        const currentIndex = routeNames.indexOf(activeTab);
        if (currentIndex === -1) return;

        // Swiped Left (finger moved right-to-left) -> Next tab to the right
        if (dx < -SWIPE_THRESHOLD || (dx < -15 && vx < -VELOCITY_THRESHOLD)) {
          if (currentIndex < routeNames.length - 1) {
            isNavigating.current = true;
            const nextTab = routeNames[currentIndex + 1];
            parentNav.navigate(nextTab);
            setTimeout(() => {
              isNavigating.current = false;
            }, 300);
          }
        }
        // Swiped Right (finger moved left-to-right) -> Previous tab to the left
        else if (dx > SWIPE_THRESHOLD || (dx > 15 && vx > VELOCITY_THRESHOLD)) {
          if (currentIndex > 0) {
            isNavigating.current = true;
            const prevTab = routeNames[currentIndex - 1];
            parentNav.navigate(prevTab);
            setTimeout(() => {
              isNavigating.current = false;
            }, 300);
          }
        }
      },

      onPanResponderTerminate: () => {},
    })
  ).current;

  return (
    <View style={styles.container} collapsable={false} {...panResponder.panHandlers}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

