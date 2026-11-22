import { ThemeColors } from '../types';

/**
 * Deep Forest & Darker Calm Kit Theme System
 * Richer emerald greens, darker charcoal inks, and high-contrast surfaces.
 */
export const lightColors: ThemeColors = {
  primary: '#1F4A38',        // Deep Forest Emerald (darker than sage)
  primaryLight: '#387057',   // Rich Forest Accent
  primaryDark: '#0D231A',    // Midnight Pine (Finora Dark Gradient)
  accent: '#7A6856',         // Deep Warm Sand
  accentLight: '#C5D4C7',    // Grounded Mist
  background: '#ECE5DB',     // Richer Warm Linen/Ivory Canvas
  surface: '#F5EFE6',        // Deepened Surface
  surfaceElevated: '#FFFFFF',// Crisp Card Container
  card: '#FFFFFF',           // Card Surface
  text: '#111814',           // Deep Obsidian Charcoal (high contrast)
  textSecondary: '#445147',  // Stronger Slate Body Text
  textTertiary: '#6F7D73',   // Muted Hint Text
  border: '#CEC4B6',         // Distinct Warm Border
  borderLight: '#DCD4C7',    // Soft Inner Border
  error: '#A82828',          // Deep Crimson Red
  errorLight: '#FBE8E8',     // Red Container Tint
  success: '#1F4A38',        // Deep Forest Success
  successLight: '#C5D4C7',   // Mist Tint
  warning: '#A06D1A',        // Darker Amber / Bronze
  warningLight: '#FDF0D5',   // Amber Tint
  stockGreen: '#1F4A38',     // Deep Forest
  stockYellow: '#A06D1A',    // Dark Amber
  stockRed: '#A82828',       // Deep Crimson
  tabBar: '#F5EFE6',         // Deepened Dock Surface
  tabBarBorder: '#CEC4B6',   // Dock Border
  statusBar: '#ECE5DB',      // Darker Linen Status Bar
  gradient: ['#1A3D2F', '#0C2017'], // Deep Luxurious Finora Emerald Gradient
  shadow: 'rgba(25, 45, 34, 0.18)', // Darker, punchier shadow
};

export const darkColors: ThemeColors = {
  primary: '#34805F',        // Luminous Deep Emerald
  primaryLight: '#4E9F7B',   // Forest Glow
  primaryDark: '#09150F',    // Pitch Forest
  accent: '#9E8C78',         // Muted Sand
  accentLight: '#263B30',    // Dark Forest Mist
  background: '#0B100D',     // Obsidian Forest Charcoal (true deep dark)
  surface: '#121814',        // Deep Surface Card
  surfaceElevated: '#1A231D',// Elevated Container
  card: '#121814',           // Card Dark
  text: '#EDF3EE',           // Clean Crisp Off-White
  textSecondary: '#94A398',  // Soft Grey Sage
  textTertiary: '#5C6C61',   // Dark Border/Text
  border: '#1F2B23',         // Subtle Dark Border
  borderLight: '#17201A',    // Dark Divider
  error: '#E56565',          // Clear Dark Red
  errorLight: '#331515',     // Dark Red Tint
  success: '#34805F',        // Dark Emerald Success
  successLight: '#14291E',   // Forest Tint
  warning: '#C99342',        // Warm Amber
  warningLight: '#30220E',
  stockGreen: '#34805F',
  stockYellow: '#C99342',
  stockRed: '#E56565',
  tabBar: '#121814',         // Obsidian Dock
  tabBarBorder: '#1F2B23',
  statusBar: '#0B100D',
  gradient: ['#163225', '#08130D'], // Pitch Emerald to Obsidian
  shadow: 'rgba(0, 0, 0, 0.65)',
};
