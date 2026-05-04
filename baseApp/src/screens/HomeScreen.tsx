import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../theme/ThemeContext';
import BannerAd from '../components/BannerAd';
import appConfig from '../../config/app.json';

const HomeScreen = () => {
  const navigation = useNavigation();
  const theme = useTheme();

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    content: {
      flex: 1,
      padding: 20,
    },
    title: {
      fontSize: 28,
      fontWeight: 'bold',
      color: theme.colors.text,
      marginBottom: 10,
    },
    subtitle: {
      fontSize: 16,
      color: theme.colors.text,
      opacity: 0.7,
      marginBottom: 30,
    },
    button: {
      backgroundColor: theme.colors.primary,
      padding: 15,
      borderRadius: 8,
      alignItems: 'center',
      marginBottom: 15,
    },
    buttonText: {
      color: '#ffffff',
      fontSize: 16,
      fontWeight: '600',
    },
    secondaryButton: {
      backgroundColor: theme.colors.secondary,
      padding: 15,
      borderRadius: 8,
      alignItems: 'center',
      marginBottom: 15,
    },
  });

  return (
    <View style={styles.container}>
      <ScrollView style={styles.content}>
        <Text style={styles.title}>Welcome to {appConfig.name}</Text>
        <Text style={styles.subtitle}>
          Your personalized mobile experience
        </Text>

        <TouchableOpacity
          style={styles.button}
          onPress={() => navigation.navigate('About' as never)}>
          <Text style={styles.buttonText}>Learn More</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => console.log('Feature coming soon')}>
          <Text style={styles.buttonText}>Explore Features</Text>
        </TouchableOpacity>
      </ScrollView>

      {appConfig.admob.enabled && <BannerAd />}
    </View>
  );
};

export default HomeScreen;
