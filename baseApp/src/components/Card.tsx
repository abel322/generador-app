import React, { ReactNode } from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

interface CardProps {
  children: ReactNode;
  style?: ViewStyle;
}

/**
 * Reusable Card component with theme-aware styling
 * Example of how to create themed components
 */
const Card = ({ children, style }: CardProps) => {
  const theme = useTheme();

  const styles = StyleSheet.create({
    card: {
      backgroundColor: '#ffffff',
      borderRadius: 8,
      padding: 16,
      marginVertical: 8,
      shadowColor: theme.colors.text,
      shadowOffset: {
        width: 0,
        height: 2,
      },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
  });

  return <View style={[styles.card, style]}>{children}</View>;
};

export default Card;
