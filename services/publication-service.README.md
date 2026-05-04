# Publication Service - Google Play API Integration

## Overview

The Publication Service handles automated publishing of generated apps to Google Play Store using Fastlane and Google Play API. This service is part of Phase 5 (Publication and Scalability) of the App Factory Pro platform.

## Features

- ✅ Fastlane integration for automated uploads
- ✅ Google Play Console authentication via service account
- ✅ Automated metadata file generation
- ✅ Support for multiple release tracks (internal, alpha, beta, production)
- ✅ APK and metadata upload capabilities
- ✅ Authentication verification

## Prerequisites

### 1. Fastlane Installation

Install Fastlane on your system:

```bash
# Using RubyGems
gem install fastlane -NV

# Or using Homebrew (macOS)
brew install fastlane
```

Verify installation:
```bash
fastlane --version
```

### 2. Google Play Console Setup

#### Step 1: Create a Service Account

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the **Google Play Android Developer API**
4. Go to **IAM & Admin** > **Service Accounts**
5. Click **Create Service Account**
6. Name it (e.g., "app-factory-publisher")
7. Grant it the **Service Account User** role
8. Click **Done**

#### Step 2: Create Service Account Key

1. Click on the created service account
2. Go to **Keys** tab
3. Click **Add Key** > **Create new key**
4. Select **JSON** format
5. Download the JSON file
6. Save it as `google-play-credentials.json` in your project root

#### Step 3: Link Service Account to Google Play Console

1. Go to [Google Play Console](https://play.google.com/console/)
2. Go to **Settings** > **API access**
3. Click **Link** next to the service account you created
4. Grant the following permissions:
   - **Release apps to production, exclude devices, and use Play App Signing**
   - **Manage store presence**
   - **View app information and download bulk reports**
5. Click **Invite user**

### 3. Environment Configuration

Add to your `.env` file:

```env
# Google Play Console
GOOGLE_PLAY_SERVICE_ACCOUNT_JSON="./google-play-credentials.json"
```

## Usage

### Basic Publication

```typescript
import { PublicationService } from './services/publication-service';

const publicationService = new PublicationService();

// Verify authentication first
const isAuthenticated = await publicationService.verifyAuthentication();
if (!isAuthenticated) {
  console.error('Google Play authentication failed');
  return;
}

// Publish to internal track
const result = await publicationService.publishToPlayStore(
  'app-123',                          // App ID
  '/path/to/app.apk',                 // APK path
  'com.example.myapp',                // Package name
  {
    title: 'My Awesome App',
    shortDescription: 'A great app',
    fullDescription: 'This is a detailed description...',
    keywords: ['productivity', 'tools'],
    category: 'productivity'
  },
  'internal'                          // Release track
);

if (result.success) {
  console.log('Published successfully:', result.url);
} else {
  console.error('Publication failed:', result.error);
}
```

### Upload Metadata Only

```typescript
// Update app metadata without uploading a new APK
const result = await publicationService.uploadMetadata(
  'com.example.myapp',
  {
    title: 'Updated App Name',
    shortDescription: 'Updated description',
    fullDescription: 'Updated full description...',
    keywords: ['updated', 'keywords'],
    category: 'productivity'
  },
  '/path/to/app/directory'
);
```

### Check Publication Status

```typescript
const status = await publicationService.getPublicationStatus('app-123');
console.log('Status:', status.status);
console.log('Message:', status.message);
```

## Release Tracks

The service supports four release tracks:

- **internal**: For internal testing (up to 100 testers)
- **alpha**: For alpha testing (closed testing)
- **beta**: For beta testing (open or closed testing)
- **production**: For public release

## Generated Files

When publishing, the service automatically creates:

```
android/
  fastlane/
    Fastfile              # Fastlane configuration
    Appfile               # App-specific configuration
    metadata/
      android/
        en-US/
          title.txt                # App title (max 50 chars)
          short_description.txt    # Short description (max 80 chars)
          full_description.txt     # Full description (max 4000 chars)
          changelogs/
            default.txt            # Release notes
```

## API Reference

### `PublicationService`

#### Methods

##### `verifyAuthentication(): Promise<boolean>`
Verifies that Google Play Console authentication is properly configured.

**Returns:** `true` if authentication is valid, throws error otherwise

##### `publishToPlayStore(appId, apkPath, packageName, metadata, track): Promise<PublicationResult>`
Publishes an app to Google Play Store.

**Parameters:**
- `appId` (string): Internal app identifier
- `apkPath` (string): Path to the APK file
- `packageName` (string): Android package name (e.g., com.example.app)
- `metadata` (AppMetadata): App metadata for store listing
- `track` (string): Release track ('internal' | 'alpha' | 'beta' | 'production')

**Returns:** `PublicationResult` with success status and URL or error

##### `uploadMetadata(packageName, metadata, appPath): Promise<PublicationResult>`
Uploads only metadata without uploading a new APK.

**Parameters:**
- `packageName` (string): Android package name
- `metadata` (AppMetadata): Updated metadata
- `appPath` (string): Path to app directory

**Returns:** `PublicationResult` with success status

##### `getPublicationStatus(appId): Promise<PublicationStatus>`
Gets the current publication status of an app.

**Parameters:**
- `appId` (string): Internal app identifier

**Returns:** `PublicationStatus` with current status and details

##### `checkFastlaneInstallation(): Promise<boolean>`
Checks if Fastlane is installed on the system.

**Returns:** `true` if Fastlane is installed, `false` otherwise

## Error Handling

The service handles various error scenarios:

- **Authentication errors**: Invalid or missing service account credentials
- **Fastlane errors**: Fastlane not installed or configuration issues
- **Upload errors**: Network issues, invalid APK, or API errors
- **Metadata errors**: Invalid metadata format or missing required fields

All errors are returned in the `PublicationResult` with descriptive error messages.

## Security Considerations

1. **Never commit** `google-play-credentials.json` to version control
2. Add it to `.gitignore`
3. Store credentials securely in production (e.g., environment variables, secret managers)
4. Rotate service account keys periodically
5. Grant minimum required permissions to the service account

## Troubleshooting

### "Service account not found"
- Ensure the JSON file path is correct
- Verify the service account is linked in Google Play Console

### "Permission denied"
- Check that the service account has the required permissions in Google Play Console
- Verify the Google Play Android Developer API is enabled

### "Fastlane command not found"
- Install Fastlane: `gem install fastlane -NV`
- Ensure Fastlane is in your PATH

### "Invalid APK"
- Verify the APK is signed correctly
- Check that the package name matches the one in Google Play Console
- Ensure the version code is higher than the current version

## Integration with App Factory Pro

This service integrates with:

- **App Generator**: Receives app metadata for publication
- **Build Pipeline**: Gets APK files after successful builds
- **AI Content Engine**: Uses AI-generated descriptions and keywords
- **Database**: Stores publication status and Play Store URLs

## Next Steps

After implementing this service (Task 17.1), the next tasks are:

- **Task 17.2**: Write property-based tests for publication workflow
- **Task 17.3**: Implement automatic listing creation with AI content
- **Task 17.4**: Implement error handling and user notifications

## References

- [Fastlane Documentation](https://docs.fastlane.tools/)
- [Google Play Developer API](https://developers.google.com/android-publisher)
- [Fastlane Supply (Google Play)](https://docs.fastlane.tools/actions/supply/)
