# Template Usage Guide

This document explains how the App Generator service uses this template to create customized apps.

## Template Processing Flow

```
1. User submits app configuration
   ↓
2. App Generator copies baseApp/ template
   ↓
3. Replace placeholders in config files
   ↓
4. Update Android manifest and build files
   ↓
5. Install dependencies
   ↓
6. Trigger build pipeline
   ↓
7. Generate APK
```

## Placeholder Replacement Map

### config/app.json
```javascript
{
  "APP_NAME" → config.name,
  "PRIMARY_COLOR" → config.colors.primary,
  "SECONDARY_COLOR" → config.colors.secondary,
  "BACKGROUND_COLOR" → config.colors.background,
  "TEXT_COLOR" → config.colors.text,
  "ADMOB_BANNER_ID" → user.admobBannerId,
  "ADMOB_INTERSTITIAL_ID" → user.admobInterstitialId
}
```

### package.json
```javascript
{
  "APP_NAME" → config.name
}
```

### app.json
```javascript
{
  "APP_NAME" → config.name
}
```

### android/app/build.gradle
```javascript
{
  "APP_PACKAGE_NAME" → generatePackageName(config.name)
}
```

### android/app/src/main/AndroidManifest.xml
```javascript
{
  "ADMOB_APP_ID" → user.admobAppId
}
```

## Example: Generating "Fitness Tracker" App

### Input Configuration
```typescript
const config: AppConfig = {
  name: "Fitness Tracker",
  category: "lifestyle",
  colors: {
    primary: "#FF6B6B",
    secondary: "#4ECDC4",
    background: "#FFFFFF",
    text: "#2C3E50"
  },
  contentType: "dynamic",
  monetization: {
    admob: {
      enabled: true,
      bannerId: "ca-app-pub-1234567890123456/1234567890",
      interstitialId: "ca-app-pub-1234567890123456/0987654321"
    }
  }
}
```

### Generated config/app.json
```json
{
  "name": "Fitness Tracker",
  "displayName": "Fitness Tracker",
  "colors": {
    "primary": "#FF6B6B",
    "secondary": "#4ECDC4",
    "background": "#FFFFFF",
    "text": "#2C3E50"
  },
  "admob": {
    "enabled": true,
    "bannerId": "ca-app-pub-1234567890123456/1234567890",
    "interstitialId": "ca-app-pub-1234567890123456/0987654321"
  }
}
```

### Generated Package Name
```
com.appfactory.fitnesstracker.1234567890
```

## Implementation in AppGeneratorService

```typescript
import fs from 'fs-extra';
import path from 'path';

class AppGeneratorService {
  async generateAppFromTemplate(config: AppConfig, userId: string): Promise<string> {
    const appId = generateUUID();
    const packageName = this.generatePackageName(config.name);
    const targetDir = path.join('generatedApps', appId);
    
    // 1. Copy template
    await fs.copy('baseApp', targetDir);
    
    // 2. Update config/app.json
    const appConfig = {
      name: config.name,
      displayName: config.name,
      colors: config.colors,
      admob: config.monetization.admob
    };
    await fs.writeJSON(
      path.join(targetDir, 'config', 'app.json'),
      appConfig,
      { spaces: 2 }
    );
    
    // 3. Update package.json
    const packageJson = await fs.readJSON(path.join(targetDir, 'package.json'));
    packageJson.name = config.name.toLowerCase().replace(/\s+/g, '-');
    await fs.writeJSON(
      path.join(targetDir, 'package.json'),
      packageJson,
      { spaces: 2 }
    );
    
    // 4. Update app.json
    await fs.writeJSON(
      path.join(targetDir, 'app.json'),
      { name: config.name, displayName: config.name },
      { spaces: 2 }
    );
    
    // 5. Replace placeholders in Android files
    await this.updateAndroidFiles(targetDir, packageName, config);
    
    // 6. Install dependencies
    await this.installDependencies(targetDir);
    
    return appId;
  }
  
  private async updateAndroidFiles(
    targetDir: string,
    packageName: string,
    config: AppConfig
  ): Promise<void> {
    // Update build.gradle
    const buildGradlePath = path.join(targetDir, 'android', 'app', 'build.gradle');
    let buildGradle = await fs.readFile(buildGradlePath, 'utf-8');
    buildGradle = buildGradle.replace(/APP_PACKAGE_NAME/g, packageName);
    await fs.writeFile(buildGradlePath, buildGradle);
    
    // Update AndroidManifest.xml
    const manifestPath = path.join(
      targetDir,
      'android',
      'app',
      'src',
      'main',
      'AndroidManifest.xml'
    );
    let manifest = await fs.readFile(manifestPath, 'utf-8');
    manifest = manifest.replace('ADMOB_APP_ID', config.monetization.admob.appId || '');
    await fs.writeFile(manifestPath, manifest);
  }
  
  private async installDependencies(targetDir: string): Promise<void> {
    const { exec } = require('child_process');
    return new Promise((resolve, reject) => {
      exec('npm install', { cwd: targetDir }, (error, stdout, stderr) => {
        if (error) reject(error);
        else resolve();
      });
    });
  }
}
```

## Category-Specific Customization

While this base template works for all categories, you can extend it with category-specific features:

### Productivity Apps
- Add task list components
- Include calendar integration
- Add reminder functionality

### Entertainment Apps
- Add media player components
- Include video/audio streaming
- Add content gallery

### Education Apps
- Add lesson/course components
- Include quiz functionality
- Add progress tracking

### Lifestyle Apps
- Add content feed components
- Include social sharing
- Add personalization features

### Business Apps
- Add dashboard components
- Include analytics charts
- Add data management

## Testing Generated Apps

After generation, test the app:

```bash
cd generatedApps/{appId}
npm install
npm run android
```

Verify:
- ✅ App launches successfully
- ✅ Colors match configuration
- ✅ Navigation works
- ✅ Banner ads display
- ✅ Theme is applied correctly
- ✅ App name is correct

## Build for Production

```bash
cd generatedApps/{appId}/android
./gradlew assembleRelease
```

The signed APK will be at:
```
android/app/build/outputs/apk/release/app-release.apk
```

## Next Steps

After implementing this template system:
1. Integrate with Build Pipeline (Task 7.2)
2. Add AI content generation (Task 10)
3. Implement category-specific templates (Future enhancement)
4. Add more screen templates (Future enhancement)
