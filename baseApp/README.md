# Base App Template

This directory contains the React Native base template used for generating all apps in App Factory Pro.

## Overview

The base template provides a complete React Native application structure with:
- ✅ React Native 0.72 configuration
- ✅ React Navigation for screen management
- ✅ AdMob integration (banner and interstitial ads)
- ✅ Dynamic theme system with customizable colors
- ✅ TypeScript support
- ✅ Basic screens (Home, About)
- ✅ Reusable components

## Directory Structure

```
baseApp/
├── config/
│   └── app.json              # Dynamic configuration (replaced per app)
├── src/
│   ├── components/
│   │   ├── BannerAd.tsx      # Banner ad component
│   │   └── InterstitialAd.tsx # Interstitial ad hook
│   ├── screens/
│   │   ├── HomeScreen.tsx    # Main home screen
│   │   └── AboutScreen.tsx   # About screen
│   └── theme/
│       └── ThemeContext.tsx  # Theme provider with dynamic colors
├── android/                  # Android native configuration
├── App.tsx                   # Root component
├── index.js                  # Entry point
├── package.json              # Dependencies
├── tsconfig.json             # TypeScript config
├── babel.config.js           # Babel config
└── metro.config.js           # Metro bundler config
```

## Configuration System

### Dynamic Configuration (config/app.json)

This file contains placeholders that are replaced during app generation:

```json
{
  "name": "APP_NAME",
  "displayName": "APP_NAME",
  "colors": {
    "primary": "PRIMARY_COLOR",
    "secondary": "SECONDARY_COLOR",
    "background": "BACKGROUND_COLOR",
    "text": "TEXT_COLOR"
  },
  "admob": {
    "enabled": true,
    "bannerId": "ADMOB_BANNER_ID",
    "interstitialId": "ADMOB_INTERSTITIAL_ID"
  }
}
```

### Placeholder Replacement

The App Generator service replaces these placeholders:
- `APP_NAME` → User's app name
- `PRIMARY_COLOR` → User's primary color (hex)
- `SECONDARY_COLOR` → User's secondary color (hex)
- `BACKGROUND_COLOR` → User's background color (hex)
- `TEXT_COLOR` → User's text color (hex)
- `ADMOB_BANNER_ID` → User's AdMob banner ad unit ID
- `ADMOB_INTERSTITIAL_ID` → User's AdMob interstitial ad unit ID
- `APP_PACKAGE_NAME` → Generated package name
- `ADMOB_APP_ID` → User's AdMob application ID

## Features

### 1. Dynamic Theme System

The theme system reads colors from `config/app.json` and provides them throughout the app:

```typescript
import { useTheme } from '../theme/ThemeContext';

const MyComponent = () => {
  const theme = useTheme();
  
  return (
    <View style={{ backgroundColor: theme.colors.primary }}>
      <Text style={{ color: theme.colors.text }}>Hello</Text>
    </View>
  );
};
```

### 2. Navigation

Uses React Navigation with Stack Navigator:
- Home Screen (initial route)
- About Screen

Easy to extend with more screens:

```typescript
<Stack.Screen 
  name="NewScreen" 
  component={NewScreen}
  options={{ title: 'New Screen' }}
/>
```

### 3. AdMob Integration

#### Banner Ads
Automatically displayed at the bottom of screens:

```typescript
import BannerAd from '../components/BannerAd';

<BannerAd />
```

#### Interstitial Ads
Use the hook to show full-screen ads:

```typescript
import { useInterstitialAd } from '../components/InterstitialAd';

const MyScreen = () => {
  const { loaded, showAd } = useInterstitialAd();
  
  const handleAction = () => {
    // Show ad before navigation or action
    showAd();
  };
};
```

### 4. Development vs Production

The template automatically uses test ad IDs in development and real IDs in production:

```typescript
const adUnitId = __DEV__ 
  ? TestIds.BANNER 
  : appConfig.admob.bannerId;
```

## Usage by App Generator

The App Generator service uses this template as follows:

1. **Copy Template**: Copy entire `baseApp/` directory to `generatedApps/{appId}/`
2. **Replace Placeholders**: Update `config/app.json` with user's configuration
3. **Update Package Files**: Replace placeholders in `package.json`, `app.json`, Android manifests
4. **Install Dependencies**: Run `npm install` in the generated app directory
5. **Build APK**: Trigger build pipeline to compile the app

### Example Generation Code

```typescript
// In AppGeneratorService
async generateApp(config: AppConfig) {
  // 1. Copy template
  await fs.copy('baseApp/', `generatedApps/${appId}/`);
  
  // 2. Update config
  const appConfig = {
    name: config.name,
    colors: config.colors,
    admob: {
      enabled: true,
      bannerId: config.admobBannerId,
      interstitialId: config.admobInterstitialId
    }
  };
  await fs.writeJSON(`generatedApps/${appId}/config/app.json`, appConfig);
  
  // 3. Replace package name in Android files
  // 4. Build APK
}
```

## Dependencies

### Core Dependencies
- `react`: 18.2.0
- `react-native`: 0.72.0
- `@react-navigation/native`: ^6.1.7
- `@react-navigation/stack`: ^6.3.17
- `react-native-google-mobile-ads`: ^12.0.0

### Navigation Dependencies
- `react-native-screens`: ^3.22.0
- `react-native-safe-area-context`: ^4.6.3
- `react-native-gesture-handler`: ^2.12.0

## Building the App

### Development
```bash
npm install
npm run android  # For Android
npm run ios      # For iOS
```

### Production Build
```bash
cd android
./gradlew assembleRelease
```

The APK will be generated at:
`android/app/build/outputs/apk/release/app-release.apk`

## Extending the Template

### Adding New Screens

1. Create screen component in `src/screens/`
2. Add to navigation in `App.tsx`
3. Import and use theme for consistent styling

### Adding New Components

1. Create component in `src/components/`
2. Use `useTheme()` hook for dynamic colors
3. Export and import where needed

### Customizing AdMob Behavior

Modify `src/components/BannerAd.tsx` or `InterstitialAd.tsx` to adjust:
- Ad sizes
- Ad placement
- Ad loading strategies
- Error handling

## Requirements Fulfilled

This template implementation satisfies:
- **Requirement 4.5**: App Generator uses App_Template to create mobile app structure
- **Requirement 13.5**: App Generator uses App_Template to create consistent app structures

The template provides a solid foundation for generating thousands of customized apps with minimal configuration.
