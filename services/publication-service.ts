// Publication Service
// Responsible for publishing apps to Google Play Store using Fastlane and Google Play API

import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';
import { AIContentEngine } from './ai-content-engine';
import { AppCategory } from '@/lib/types';
import { emitAppEvent } from '@/lib/events';
import { publicationLogger } from '@/lib/logger';
import { alertService } from '@/lib/alert-service';

const execAsync = promisify(exec);

interface PublicationResult {
  success: boolean;
  url?: string;
  error?: string;
}

interface PublicationStatus {
  status: 'not_published' | 'publishing' | 'published' | 'failed';
  message?: string;
  playStoreUrl?: string;
}

interface AppMetadata {
  title: string;
  shortDescription: string;
  fullDescription: string;
  keywords: string[];
  category: string;
}

export class PublicationService {
  private serviceAccountPath: string;
  private fastlaneConfigured: boolean = false;
  private aiContentEngine: AIContentEngine;

  constructor() {
    this.serviceAccountPath = process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON || './google-play-credentials.json';
    this.aiContentEngine = new AIContentEngine();
  }

  /**
   * Initialize Fastlane configuration for Google Play publishing
   */
  private async initializeFastlane(appPath: string): Promise<void> {
    try {
      const fastlaneDir = path.join(appPath, 'android', 'fastlane');
      
      // Create fastlane directory if it doesn't exist
      await fs.mkdir(fastlaneDir, { recursive: true });

      // Create Fastfile with Google Play upload configuration
      const fastfileContent = `
default_platform(:android)

platform :android do
  desc "Upload APK to Google Play Console"
  lane :deploy do |options|
    upload_to_play_store(
      json_key: ENV['GOOGLE_PLAY_SERVICE_ACCOUNT_JSON'],
      package_name: options[:package_name],
      apk: options[:apk_path],
      track: options[:track] || 'internal',
      skip_upload_metadata: false,
      skip_upload_images: false,
      skip_upload_screenshots: false
    )
  end

  desc "Upload metadata to Google Play Console"
  lane :upload_metadata do |options|
    upload_to_play_store(
      json_key: ENV['GOOGLE_PLAY_SERVICE_ACCOUNT_JSON'],
      package_name: options[:package_name],
      skip_upload_apk: true,
      skip_upload_aab: true,
      skip_upload_images: true,
      skip_upload_screenshots: true
    )
  end
end
`;

      await fs.writeFile(path.join(fastlaneDir, 'Fastfile'), fastfileContent.trim());

      // Create Appfile
      const appfileContent = `
json_key_file(ENV['GOOGLE_PLAY_SERVICE_ACCOUNT_JSON'])
`;

      await fs.writeFile(path.join(fastlaneDir, 'Appfile'), appfileContent.trim());

      this.fastlaneConfigured = true;
    } catch (error) {
      throw new Error(`Failed to initialize Fastlane: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Verify Google Play Console authentication
   */
  async verifyAuthentication(): Promise<boolean> {
    try {
      // Check if service account JSON file exists
      try {
        await fs.access(this.serviceAccountPath);
      } catch (accessError) {
        throw new Error('Google Play authentication verification failed');
      }

      // Validate JSON structure
      const content = await fs.readFile(this.serviceAccountPath, 'utf-8');
      
      let credentials: any;
      try {
        credentials = JSON.parse(content);
      } catch (parseError) {
        throw new Error('Google Play authentication verification failed');
      }

      // Verify required fields
      const requiredFields = ['type', 'project_id', 'private_key_id', 'private_key', 'client_email'];
      const hasAllFields = requiredFields.every(field => field in credentials);

      if (!hasAllFields) {
        throw new Error('Service account JSON is missing required fields');
      }

      if (credentials.type !== 'service_account') {
        throw new Error('Invalid service account type');
      }

      return true;
    } catch (error) {
      // Re-throw validation errors with their original messages
      if (error instanceof Error) {
        if (error.message === 'Service account JSON is missing required fields' ||
            error.message === 'Invalid service account type') {
          throw error;
        }
      }
      // For all other errors (file not found, etc.), throw generic error
      throw new Error('Google Play authentication verification failed');
    }
  }

  /**
   * Create metadata files for Google Play Store listing
   */
  private async createMetadataFiles(appPath: string, packageName: string, metadata: AppMetadata): Promise<void> {
    try {
      const metadataDir = path.join(appPath, 'android', 'fastlane', 'metadata', 'android', 'en-US');
      await fs.mkdir(metadataDir, { recursive: true });

      // Create title file (max 50 characters)
      const title = metadata.title.substring(0, 50);
      await fs.writeFile(path.join(metadataDir, 'title.txt'), title);

      // Create short description file (max 80 characters)
      const shortDesc = metadata.shortDescription.substring(0, 80);
      await fs.writeFile(path.join(metadataDir, 'short_description.txt'), shortDesc);

      // Create full description file (max 4000 characters)
      const fullDesc = metadata.fullDescription.substring(0, 4000);
      await fs.writeFile(path.join(metadataDir, 'full_description.txt'), fullDesc);

      // Create changelogs directory
      const changelogsDir = path.join(metadataDir, 'changelogs');
      await fs.mkdir(changelogsDir, { recursive: true });

      // Create initial changelog
      await fs.writeFile(path.join(changelogsDir, 'default.txt'), 'Initial release');

    } catch (error) {
      throw new Error(`Failed to create metadata files: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Log publication error to console and optionally to database
   * Validates: Requirements 9.5
   */
  private logPublicationError(
    appId: string,
    operation: string,
    error: Error | string,
    context?: Record<string, any>
  ): void {
    const errorMessage = error instanceof Error ? error.message : error;
    const errorStack = error instanceof Error ? error.stack : undefined;

    publicationLogger.error(
      `Publication error during ${operation}`,
      error instanceof Error ? error : new Error(error),
      {
        appId,
        operation,
        ...context
      }
    );

    // Send alert for publication failures
    alertService.alertPublicationFailure(
      appId,
      error instanceof Error ? error : new Error(error)
    );

    // In a production system, this would also:
    // 1. Store error in database for audit trail
    // 2. Send to error monitoring service (e.g., Sentry)
    // 3. Create alert for critical errors
  }

  /**
   * Notify user of publication failure via event system
   * Validates: Requirements 9.5
   */
  private notifyPublicationFailure(
    appId: string,
    userId: string,
    error: string,
    operation: string
  ): void {
    emitAppEvent('publication:failed', appId, userId, {
      error,
      operation,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Publish app to Google Play Store
   */
  async publishToPlayStore(
    appId: string,
    apkPath: string,
    packageName: string,
    metadata: AppMetadata,
    track: 'internal' | 'alpha' | 'beta' | 'production' = 'internal',
    userId?: string
  ): Promise<PublicationResult> {
    try {
      // Verify authentication first
      await this.verifyAuthentication();

      // Get app directory from APK path
      const appPath = path.dirname(path.dirname(apkPath));

      // Initialize Fastlane configuration
      await this.initializeFastlane(appPath);

      // Create metadata files
      await this.createMetadataFiles(appPath, packageName, metadata);

      // Set environment variable for service account
      const env = {
        ...process.env,
        GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: this.serviceAccountPath
      };

      // Execute Fastlane deploy command
      const fastlaneDir = path.join(appPath, 'android', 'fastlane');
      const command = `cd "${fastlaneDir}" && fastlane android deploy package_name:${packageName} apk_path:"${apkPath}" track:${track}`;

      const { stdout, stderr } = await execAsync(command, { env });

      // Check for success indicators in output
      if (stdout.includes('Successfully uploaded') || stdout.includes('Successfully finished')) {
        const playStoreUrl = `https://play.google.com/store/apps/details?id=${packageName}`;
        return {
          success: true,
          url: playStoreUrl
        };
      }

      // If we got here, something went wrong
      const errorMsg = stderr || 'Publication failed without specific error';
      
      // Log error and notify user
      this.logPublicationError(appId, 'publishToPlayStore', errorMsg, {
        packageName,
        track,
        apkPath
      });
      
      if (userId) {
        this.notifyPublicationFailure(appId, userId, errorMsg, 'publishToPlayStore');
      }

      return {
        success: false,
        error: errorMsg
      };

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error during publication';
      
      // Log error and notify user
      this.logPublicationError(appId, 'publishToPlayStore', error instanceof Error ? error : errorMsg, {
        packageName,
        track,
        apkPath
      });
      
      if (userId) {
        this.notifyPublicationFailure(appId, userId, errorMsg, 'publishToPlayStore');
      }

      return {
        success: false,
        error: errorMsg
      };
    }
  }

  /**
   * Upload only metadata to Google Play Store (without APK)
   */
  async uploadMetadata(
    packageName: string,
    metadata: AppMetadata,
    appPath: string,
    appId?: string,
    userId?: string
  ): Promise<PublicationResult> {
    try {
      // Verify authentication
      await this.verifyAuthentication();

      // Initialize Fastlane
      await this.initializeFastlane(appPath);

      // Create metadata files
      await this.createMetadataFiles(appPath, packageName, metadata);

      // Set environment variable
      const env = {
        ...process.env,
        GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: this.serviceAccountPath
      };

      // Execute Fastlane metadata upload command
      const fastlaneDir = path.join(appPath, 'android', 'fastlane');
      const command = `cd "${fastlaneDir}" && fastlane android upload_metadata package_name:${packageName}`;

      const { stdout, stderr } = await execAsync(command, { env });

      if (stdout.includes('Successfully uploaded') || stdout.includes('Successfully finished')) {
        return { success: true };
      }

      const errorMsg = stderr || 'Metadata upload failed';
      
      // Log error and notify user if appId and userId provided
      if (appId) {
        this.logPublicationError(appId, 'uploadMetadata', errorMsg, {
          packageName,
          appPath
        });
        
        if (userId) {
          this.notifyPublicationFailure(appId, userId, errorMsg, 'uploadMetadata');
        }
      }

      return {
        success: false,
        error: errorMsg
      };

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error during metadata upload';
      
      // Log error and notify user if appId and userId provided
      if (appId) {
        this.logPublicationError(appId, 'uploadMetadata', error instanceof Error ? error : errorMsg, {
          packageName,
          appPath
        });
        
        if (userId) {
          this.notifyPublicationFailure(appId, userId, errorMsg, 'uploadMetadata');
        }
      }

      return {
        success: false,
        error: errorMsg
      };
    }
  }

  /**
   * Create and publish app listing automatically with AI-generated content
   * Validates: Requirements 9.3, 9.4, 9.5
   */
  async createAndPublishListing(
    appId: string,
    appName: string,
    category: AppCategory,
    apkPath: string,
    packageName: string,
    track: 'internal' | 'alpha' | 'beta' | 'production' = 'internal',
    userId?: string
  ): Promise<PublicationResult> {
    try {
      // Generate AI content for the listing
      const description = await this.aiContentEngine.generateDescription(appName, category);
      const keywords = await this.aiContentEngine.generateKeywords(appName, category);

      // Create short description from the first sentence of full description
      const shortDescription = this.extractShortDescription(description);

      // Prepare metadata with AI-generated content
      const metadata: AppMetadata = {
        title: appName,
        shortDescription,
        fullDescription: description,
        keywords,
        category
      };

      // Publish to Play Store with AI-generated metadata
      return await this.publishToPlayStore(
        appId,
        apkPath,
        packageName,
        metadata,
        track,
        userId
      );
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Failed to create and publish listing';
      
      // Log error and notify user
      this.logPublicationError(appId, 'createAndPublishListing', error instanceof Error ? error : errorMsg, {
        appName,
        category,
        packageName,
        track
      });
      
      if (userId) {
        this.notifyPublicationFailure(appId, userId, errorMsg, 'createAndPublishListing');
      }

      return {
        success: false,
        error: errorMsg
      };
    }
  }

  /**
   * Extract short description from full description
   * Takes first sentence or first 80 characters
   */
  private extractShortDescription(fullDescription: string): string {
    // Try to get first sentence
    const firstSentence = fullDescription.split(/[.!?]/)[0];
    
    if (firstSentence && firstSentence.length <= 80) {
      return firstSentence.trim();
    }

    // If first sentence is too long, truncate to 80 chars
    return fullDescription.substring(0, 77).trim() + '...';
  }

  /**
   * Update existing app listing with AI-generated content
   * Validates: Requirements 9.3, 9.4, 9.5
   */
  async updateListingWithAIContent(
    appName: string,
    category: AppCategory,
    packageName: string,
    appPath: string,
    appId?: string,
    userId?: string
  ): Promise<PublicationResult> {
    try {
      // Generate fresh AI content
      const description = await this.aiContentEngine.generateDescription(appName, category);
      const keywords = await this.aiContentEngine.generateKeywords(appName, category);
      const shortDescription = this.extractShortDescription(description);

      // Prepare metadata
      const metadata: AppMetadata = {
        title: appName,
        shortDescription,
        fullDescription: description,
        keywords,
        category
      };

      // Upload metadata only (no APK)
      return await this.uploadMetadata(packageName, metadata, appPath, appId, userId);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Failed to update listing with AI content';
      
      // Log error and notify user if appId and userId provided
      if (appId) {
        this.logPublicationError(appId, 'updateListingWithAIContent', error instanceof Error ? error : errorMsg, {
          appName,
          category,
          packageName
        });
        
        if (userId) {
          this.notifyPublicationFailure(appId, userId, errorMsg, 'updateListingWithAIContent');
        }
      }

      return {
        success: false,
        error: errorMsg
      };
    }
  }

  /**
   * Batch publish multiple apps with AI-generated listings
   * Validates: Requirements 9.3, 9.4, 9.5
   */
  async batchPublishWithAIContent(
    apps: Array<{
      appId: string;
      appName: string;
      category: AppCategory;
      apkPath: string;
      packageName: string;
      userId?: string;
    }>,
    track: 'internal' | 'alpha' | 'beta' | 'production' = 'internal'
  ): Promise<Array<{ appId: string; result: PublicationResult }>> {
    const results: Array<{ appId: string; result: PublicationResult }> = [];

    // Process apps sequentially to avoid rate limiting
    for (const app of apps) {
      const result = await this.createAndPublishListing(
        app.appId,
        app.appName,
        app.category,
        app.apkPath,
        app.packageName,
        track,
        app.userId
      );

      results.push({
        appId: app.appId,
        result
      });

      // Add delay between publications to avoid rate limiting
      if (results.length < apps.length) {
        await this.delay(2000); // 2 second delay between publications
      }
    }

    return results;
  }

  /**
   * Delay helper for rate limiting
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get publication status for an app
   */
  async getPublicationStatus(appId: string): Promise<PublicationStatus> {
    // This would typically query the database to get the current publication status
    // For now, returning a placeholder implementation
    // In a real implementation, this would:
    // 1. Query the database for the app's publication status
    // 2. Optionally query Google Play API to verify current status
    // 3. Return the consolidated status
    
    return {
      status: 'not_published',
      message: 'Status check not yet implemented - requires database integration'
    };
  }

  /**
   * Check if Fastlane is installed on the system
   */
  async checkFastlaneInstallation(): Promise<boolean> {
    try {
      const { stdout } = await execAsync('fastlane --version');
      return stdout.includes('fastlane');
    } catch {
      return false;
    }
  }

  /**
   * Get installation instructions for Fastlane
   */
  getFastlaneInstallationInstructions(): string {
    return `
Fastlane is not installed. To install Fastlane:

1. Install Ruby (if not already installed)
2. Run: gem install fastlane -NV
3. Or use Homebrew: brew install fastlane

For more information, visit: https://docs.fastlane.tools/getting-started/ios/setup/
`;
  }
}
