import React, { useState } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { BannerAd as GoogleBannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';
import appConfig from '../../config/app.json';

/**
 * BannerAd Component
 * Validates: Requirement 8.1 - Automatically integrate banner ads
 * Validates: Requirement 8.4 - Implement ad loading with fallback mechanisms
 */
const BannerAd = () => {
  const [adError, setAdError] = useState<string | null>(null);
  const [adLoaded, setAdLoaded] = useState(false);

  // Use test ad ID in development, real ID in production
  const adUnitId = __DEV__ 
    ? TestIds.BANNER 
    : appConfig.admob.bannerId;

  // Check if AdMob is enabled in config
  if (!appConfig.admob.enabled) {
    return null;
  }

  return (
    <View style={styles.container}>
      {adError && !adLoaded ? (
        <View style={styles.fallback}>
          <Text style={styles.fallbackText}>Ad space</Text>
        </View>
      ) : (
        <GoogleBannerAd
          unitId={adUnitId}
          size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
          requestOptions={{
            requestNonPersonalizedAdsOnly: false,
          }}
          onAdLoaded={() => {
            console.log('Banner ad loaded successfully');
            setAdLoaded(true);
            setAdError(null);
          }}
          onAdFailedToLoad={(error) => {
            console.error('Banner ad failed to load:', error);
            setAdError(error.message);
            // Fallback: Show placeholder instead of ad
          }}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    minHeight: 50,
  },
  fallback: {
    width: '100%',
    height: 50,
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fallbackText: {
    color: '#999',
    fontSize: 12,
  },
});

export default BannerAd;
