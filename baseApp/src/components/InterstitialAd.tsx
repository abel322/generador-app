import { useEffect, useState } from 'react';
import { InterstitialAd, AdEventType, TestIds } from 'react-native-google-mobile-ads';
import appConfig from '../../config/app.json';

/**
 * Interstitial Ad Hook
 * Validates: Requirement 8.2 - Configure interstitial ads for app transitions
 * Validates: Requirement 8.4 - Implement ad loading with fallback mechanisms
 */

// Use test ad ID in development, real ID in production
const adUnitId = __DEV__ 
  ? TestIds.INTERSTITIAL 
  : appConfig.admob.interstitialId;

let interstitial: InterstitialAd | null = null;

// Initialize interstitial ad only if AdMob is enabled
if (appConfig.admob.enabled) {
  interstitial = InterstitialAd.createForAdRequest(adUnitId, {
    requestNonPersonalizedAdsOnly: false,
  });
}

export const useInterstitialAd = () => {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const MAX_RETRIES = 3;

  useEffect(() => {
    // If AdMob is disabled, don't load ads
    if (!appConfig.admob.enabled || !interstitial) {
      return;
    }

    const unsubscribeLoaded = interstitial.addAdEventListener(
      AdEventType.LOADED,
      () => {
        setLoaded(true);
        setError(null);
        setRetryCount(0);
        console.log('Interstitial ad loaded successfully');
      }
    );

    const unsubscribeClosed = interstitial.addAdEventListener(
      AdEventType.CLOSED,
      () => {
        setLoaded(false);
        // Load a new ad after the current one is closed
        if (interstitial) {
          interstitial.load();
        }
      }
    );

    const unsubscribeError = interstitial.addAdEventListener(
      AdEventType.ERROR,
      (adError) => {
        console.error('Interstitial ad error:', adError);
        setError(adError.message);
        setLoaded(false);
        
        // Retry loading with exponential backoff
        if (retryCount < MAX_RETRIES) {
          const retryDelay = Math.pow(2, retryCount) * 1000; // 1s, 2s, 4s
          console.log(`Retrying interstitial ad load in ${retryDelay}ms (attempt ${retryCount + 1}/${MAX_RETRIES})`);
          
          setTimeout(() => {
            if (interstitial) {
              interstitial.load();
              setRetryCount(prev => prev + 1);
            }
          }, retryDelay);
        } else {
          console.log('Max retry attempts reached for interstitial ad');
        }
      }
    );

    // Start loading the interstitial ad
    interstitial.load();

    // Cleanup
    return () => {
      unsubscribeLoaded();
      unsubscribeClosed();
      unsubscribeError();
    };
  }, [retryCount]);

  const showAd = () => {
    if (!appConfig.admob.enabled) {
      console.log('AdMob is disabled in config');
      return;
    }

    if (loaded && interstitial) {
      interstitial.show();
    } else {
      console.log('Interstitial ad not ready yet');
      // Fallback: Continue without showing ad
    }
  };

  return { loaded, showAd, error };
};
