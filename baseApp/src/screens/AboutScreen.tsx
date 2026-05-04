import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import BannerAd from '../components/BannerAd';
import appConfig from '../../config/app.json';

const AboutScreen = () => {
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
      fontSize: 24,
      fontWeight: 'bold',
      color: theme.colors.text,
      marginBottom: 15,
    },
    paragraph: {
      fontSize: 16,
      color: theme.colors.text,
      lineHeight: 24,
      marginBottom: 15,
    },
    section: {
      marginBottom: 20,
    },
    sectionTitle: {
      fontSize: 18,
      fontWeight: '600',
      color: theme.colors.primary,
      marginBottom: 10,
    },
  });

  return (
    <View style={styles.container}>
      <ScrollView style={styles.content}>
        <Text style={styles.title}>About {appConfig.name}</Text>
        
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Our Mission</Text>
          <Text style={styles.paragraph}>
            We are dedicated to providing you with the best mobile experience
            possible. Our app is designed with your needs in mind.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Features</Text>
          <Text style={styles.paragraph}>
            • Intuitive user interface{'\n'}
            • Fast and responsive{'\n'}
            • Regular updates{'\n'}
            • Personalized experience
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Contact</Text>
          <Text style={styles.paragraph}>
            Have questions or feedback? We'd love to hear from you!
          </Text>
        </View>
      </ScrollView>

      {appConfig.admob.enabled && <BannerAd />}
    </View>
  );
};

export default AboutScreen;
