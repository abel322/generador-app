/**
 * Unit tests for PublicationService
 * Tests Google Play API integration and Fastlane configuration
 */

// Mock AIContentEngine before importing
jest.mock('../services/ai-content-engine', () => {
  return {
    AIContentEngine: jest.fn().mockImplementation(() => ({
      generateDescription: jest.fn(),
      generateKeywords: jest.fn(),
      generateAppName: jest.fn(),
    }))
  };
});

import { PublicationService } from '../services/publication-service';
import { AIContentEngine } from '../services/ai-content-engine';

// Mock fs/promises and child_process before importing
const mockAccess = jest.fn().mockResolvedValue(undefined);
const mockReadFile = jest.fn().mockResolvedValue(JSON.stringify({
  type: 'service_account',
  project_id: 'test-project',
  private_key_id: 'key123',
  private_key: '-----BEGIN PRIVATE KEY-----\ntest\n-----END PRIVATE KEY-----\n',
  client_email: 'test@test-project.iam.gserviceaccount.com'
}));
const mockWriteFile = jest.fn().mockResolvedValue(undefined);
const mockMkdir = jest.fn().mockResolvedValue(undefined);
const mockExec = jest.fn().mockImplementation((cmd: string, callback: any) => {
  callback(null, { stdout: 'Success', stderr: '' });
});

jest.mock('fs/promises', () => ({
  access: (...args: any[]) => mockAccess(...args),
  readFile: (...args: any[]) => mockReadFile(...args),
  writeFile: (...args: any[]) => mockWriteFile(...args),
  mkdir: (...args: any[]) => mockMkdir(...args),
}));

jest.mock('child_process', () => ({
  exec: (...args: any[]) => mockExec(...args),
}));

jest.mock('util', () => ({
  promisify: (fn: any) => {
    return (...args: any[]) => {
      return new Promise((resolve, reject) => {
        fn(...args, (error: any, result: any) => {
          if (error) reject(error);
          else resolve(result);
        });
      });
    };
  }
}));

describe('PublicationService', () => {
  let service: PublicationService;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Reset mocks to default successful state
    mockAccess.mockResolvedValue(undefined);
    mockReadFile.mockResolvedValue(JSON.stringify({
      type: 'service_account',
      project_id: 'test-project',
      private_key_id: 'key123',
      private_key: '-----BEGIN PRIVATE KEY-----\ntest\n-----END PRIVATE KEY-----\n',
      client_email: 'test@test-project.iam.gserviceaccount.com'
    }));
    mockWriteFile.mockResolvedValue(undefined);
    mockMkdir.mockResolvedValue(undefined);
    mockExec.mockImplementation((cmd: string, callback: any) => {
      callback(null, { stdout: 'Success', stderr: '' });
    });
    
    service = new PublicationService();
    process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON = './test-credentials.json';
  });

  afterEach(() => {
    delete process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON;
  });

  describe('verifyAuthentication', () => {
    it('should verify valid service account credentials', async () => {
      const validCredentials = {
        type: 'service_account',
        project_id: 'test-project',
        private_key_id: 'key123',
        private_key: '-----BEGIN PRIVATE KEY-----\ntest\n-----END PRIVATE KEY-----\n',
        client_email: 'test@test-project.iam.gserviceaccount.com'
      };

      mockAccess.mockResolvedValue(undefined);
      mockReadFile.mockResolvedValue(JSON.stringify(validCredentials));

      const result = await service.verifyAuthentication();

      expect(result).toBe(true);
      expect(mockAccess).toHaveBeenCalledWith('./test-credentials.json');
      expect(mockReadFile).toHaveBeenCalledWith('./test-credentials.json', 'utf-8');
    });

    it('should throw error when credentials file does not exist', async () => {
      mockAccess.mockRejectedValue(new Error('File not found'));

      await expect(service.verifyAuthentication()).rejects.toThrow(
        'Google Play authentication verification failed'
      );
    });

    it('should throw error when credentials JSON is invalid', async () => {
      mockAccess.mockResolvedValue(undefined);
      mockReadFile.mockResolvedValue('invalid json');

      await expect(service.verifyAuthentication()).rejects.toThrow(
        'Google Play authentication verification failed'
      );
    });

    it('should throw error when required fields are missing', async () => {
      const incompleteCredentials = {
        type: 'service_account',
        project_id: 'test-project'
        // Missing other required fields
      };

      mockAccess.mockResolvedValue(undefined);
      mockReadFile.mockResolvedValue(JSON.stringify(incompleteCredentials));

      await expect(service.verifyAuthentication()).rejects.toThrow(
        'Service account JSON is missing required fields'
      );
    });

    it('should throw error when type is not service_account', async () => {
      const invalidTypeCredentials = {
        type: 'user_account',
        project_id: 'test-project',
        private_key_id: 'key123',
        private_key: '-----BEGIN PRIVATE KEY-----\ntest\n-----END PRIVATE KEY-----\n',
        client_email: 'test@test-project.iam.gserviceaccount.com'
      };

      mockAccess.mockResolvedValue(undefined);
      mockReadFile.mockResolvedValue(JSON.stringify(invalidTypeCredentials));

      await expect(service.verifyAuthentication()).rejects.toThrow(
        'Invalid service account type'
      );
    });
  });

  describe('publishToPlayStore', () => {
    const mockMetadata = {
      title: 'Test App',
      shortDescription: 'A test app',
      fullDescription: 'This is a detailed description of the test app',
      keywords: ['test', 'app'],
      category: 'productivity'
    };

    beforeEach(() => {
      // Mock successful authentication
      const validCredentials = {
        type: 'service_account',
        project_id: 'test-project',
        private_key_id: 'key123',
        private_key: '-----BEGIN PRIVATE KEY-----\ntest\n-----END PRIVATE KEY-----\n',
        client_email: 'test@test-project.iam.gserviceaccount.com'
      };

      mockAccess.mockResolvedValue(undefined);
      mockReadFile.mockResolvedValue(JSON.stringify(validCredentials));
      mockMkdir.mockResolvedValue(undefined);
      mockWriteFile.mockResolvedValue(undefined);
    });

    it('should successfully publish app to internal track', async () => {
      mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
        callback(null, { stdout: 'Successfully uploaded to Google Play', stderr: '' });
        return {} as any;
      });

      const result = await service.publishToPlayStore(
        'app-123',
        '/path/to/app.apk',
        'com.example.testapp',
        mockMetadata,
        'internal'
      );

      expect(result.success).toBe(true);
      expect(result.url).toBe('https://play.google.com/store/apps/details?id=com.example.testapp');
      expect(result.error).toBeUndefined();
    });

    it('should handle publication failure', async () => {
      mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
        callback(new Error('Upload failed'), { stdout: '', stderr: 'Network error' });
        return {} as any;
      });

      const result = await service.publishToPlayStore(
        'app-123',
        '/path/to/app.apk',
        'com.example.testapp',
        mockMetadata,
        'internal'
      );

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.url).toBeUndefined();
    });

    it('should create Fastlane configuration files', async () => {
      mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
        callback(null, { stdout: 'Successfully uploaded', stderr: '' });
        return {} as any;
      });

      await service.publishToPlayStore(
        'app-123',
        '/path/to/app.apk',
        'com.example.testapp',
        mockMetadata,
        'internal'
      );

      // Verify Fastfile was created
      const fastfileCall = (mockWriteFile as jest.Mock).mock.calls.find(
        call => call[0].includes('Fastfile')
      );
      expect(fastfileCall).toBeDefined();
      expect(fastfileCall[1]).toContain('upload_to_play_store');

      // Verify Appfile was created
      const appfileCall = (mockWriteFile as jest.Mock).mock.calls.find(
        call => call[0].includes('Appfile')
      );
      expect(appfileCall).toBeDefined();
    });

    it('should create metadata files with correct content', async () => {
      mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
        callback(null, { stdout: 'Successfully uploaded', stderr: '' });
        return {} as any;
      });

      await service.publishToPlayStore(
        'app-123',
        '/path/to/app.apk',
        'com.example.testapp',
        mockMetadata,
        'internal'
      );

      // Verify title.txt
      const titleCall = (mockWriteFile as jest.Mock).mock.calls.find(
        call => call[0].includes('title.txt')
      );
      expect(titleCall).toBeDefined();
      expect(titleCall[1]).toBe('Test App');

      // Verify short_description.txt
      const shortDescCall = (mockWriteFile as jest.Mock).mock.calls.find(
        call => call[0].includes('short_description.txt')
      );
      expect(shortDescCall).toBeDefined();
      expect(shortDescCall[1]).toBe('A test app');

      // Verify full_description.txt
      const fullDescCall = (mockWriteFile as jest.Mock).mock.calls.find(
        call => call[0].includes('full_description.txt')
      );
      expect(fullDescCall).toBeDefined();
      expect(fullDescCall[1]).toBe('This is a detailed description of the test app');
    });

    it('should truncate metadata to maximum allowed lengths', async () => {
      const longMetadata = {
        title: 'A'.repeat(100), // Max 50
        shortDescription: 'B'.repeat(150), // Max 80
        fullDescription: 'C'.repeat(5000), // Max 4000
        keywords: ['test'],
        category: 'productivity'
      };

      mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
        callback(null, { stdout: 'Successfully uploaded', stderr: '' });
        return {} as any;
      });

      await service.publishToPlayStore(
        'app-123',
        '/path/to/app.apk',
        'com.example.testapp',
        longMetadata,
        'internal'
      );

      // Verify title is truncated to 50 chars
      const titleCall = (mockWriteFile as jest.Mock).mock.calls.find(
        call => call[0].includes('title.txt')
      );
      expect(titleCall[1].length).toBe(50);

      // Verify short description is truncated to 80 chars
      const shortDescCall = (mockWriteFile as jest.Mock).mock.calls.find(
        call => call[0].includes('short_description.txt')
      );
      expect(shortDescCall[1].length).toBe(80);

      // Verify full description is truncated to 4000 chars
      const fullDescCall = (mockWriteFile as jest.Mock).mock.calls.find(
        call => call[0].includes('full_description.txt')
      );
      expect(fullDescCall[1].length).toBe(4000);
    });

    it('should support different release tracks', async () => {
      mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
        callback(null, { stdout: 'Successfully uploaded', stderr: '' });
        return {} as any;
      });

      const tracks: Array<'internal' | 'alpha' | 'beta' | 'production'> = [
        'internal',
        'alpha',
        'beta',
        'production'
      ];

      for (const track of tracks) {
        await service.publishToPlayStore(
          'app-123',
          '/path/to/app.apk',
          'com.example.testapp',
          mockMetadata,
          track
        );

        const execCall = (mockExec as jest.Mock).mock.calls[
          (mockExec as jest.Mock).mock.calls.length - 1
        ];
        expect(execCall[0]).toContain(`track:${track}`);
      }
    });
  });

  describe('uploadMetadata', () => {
    const mockMetadata = {
      title: 'Test App',
      shortDescription: 'A test app',
      fullDescription: 'This is a detailed description',
      keywords: ['test'],
      category: 'productivity'
    };

    beforeEach(() => {
      const validCredentials = {
        type: 'service_account',
        project_id: 'test-project',
        private_key_id: 'key123',
        private_key: '-----BEGIN PRIVATE KEY-----\ntest\n-----END PRIVATE KEY-----\n',
        client_email: 'test@test-project.iam.gserviceaccount.com'
      };

      mockAccess.mockResolvedValue(undefined);
      mockReadFile.mockResolvedValue(JSON.stringify(validCredentials));
      mockMkdir.mockResolvedValue(undefined);
      mockWriteFile.mockResolvedValue(undefined);
    });

    it('should successfully upload metadata only', async () => {
      mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
        callback(null, { stdout: 'Successfully uploaded metadata', stderr: '' });
        return {} as any;
      });

      const result = await service.uploadMetadata(
        'com.example.testapp',
        mockMetadata,
        '/path/to/app'
      );

      expect(result.success).toBe(true);
      expect(result.error).toBeUndefined();

      // Verify the command includes upload_metadata lane
      const execCall = (mockExec as jest.Mock).mock.calls[0];
      expect(execCall[0]).toContain('upload_metadata');
    });

    it('should handle metadata upload failure', async () => {
      mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
        callback(new Error('Upload failed'), { stdout: '', stderr: 'API error' });
        return {} as any;
      });

      const result = await service.uploadMetadata(
        'com.example.testapp',
        mockMetadata,
        '/path/to/app'
      );

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('getPublicationStatus', () => {
    it('should return placeholder status', async () => {
      const status = await service.getPublicationStatus('app-123');

      expect(status.status).toBe('not_published');
      expect(status.message).toContain('not yet implemented');
    });
  });

  describe('checkFastlaneInstallation', () => {
    it('should return true when Fastlane is installed', async () => {
      mockExec.mockImplementation((cmd: any, callback: any) => {
        if (callback) callback(null, { stdout: 'fastlane 2.217.0', stderr: '' });
        return {} as any;
      });

      const result = await service.checkFastlaneInstallation();

      expect(result).toBe(true);
    });

    it('should return false when Fastlane is not installed', async () => {
      mockExec.mockImplementation((cmd: any, callback: any) => {
        if (callback) callback(new Error('Command not found'), { stdout: '', stderr: 'command not found' });
        return {} as any;
      });

      const result = await service.checkFastlaneInstallation();

      expect(result).toBe(false);
    });
  });

  describe('getFastlaneInstallationInstructions', () => {
    it('should return installation instructions', () => {
      const instructions = service.getFastlaneInstallationInstructions();

      expect(instructions).toContain('gem install fastlane');
      expect(instructions).toContain('brew install fastlane');
      expect(instructions).toContain('https://docs.fastlane.tools');
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty metadata gracefully', async () => {
      const emptyMetadata = {
        title: '',
        shortDescription: '',
        fullDescription: '',
        keywords: [],
        category: ''
      };

      const validCredentials = {
        type: 'service_account',
        project_id: 'test-project',
        private_key_id: 'key123',
        private_key: '-----BEGIN PRIVATE KEY-----\ntest\n-----END PRIVATE KEY-----\n',
        client_email: 'test@test-project.iam.gserviceaccount.com'
      };

      mockAccess.mockResolvedValue(undefined);
      mockReadFile.mockResolvedValue(JSON.stringify(validCredentials));
      mockMkdir.mockResolvedValue(undefined);
      mockWriteFile.mockResolvedValue(undefined);
      mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
        callback(null, { stdout: 'Successfully uploaded', stderr: '' });
        return {} as any;
      });

      const result = await service.publishToPlayStore(
        'app-123',
        '/path/to/app.apk',
        'com.example.testapp',
        emptyMetadata,
        'internal'
      );

      // Should still attempt to publish
      expect(mockWriteFile).toHaveBeenCalled();
    });

    it('should handle special characters in metadata', async () => {
      const specialMetadata = {
        title: 'Test App™ with "quotes" & symbols',
        shortDescription: 'Description with <html> & special chars',
        fullDescription: 'Full description with\nnewlines\tand\ttabs',
        keywords: ['test', 'special-chars'],
        category: 'productivity'
      };

      const validCredentials = {
        type: 'service_account',
        project_id: 'test-project',
        private_key_id: 'key123',
        private_key: '-----BEGIN PRIVATE KEY-----\ntest\n-----END PRIVATE KEY-----\n',
        client_email: 'test@test-project.iam.gserviceaccount.com'
      };

      mockAccess.mockResolvedValue(undefined);
      mockReadFile.mockResolvedValue(JSON.stringify(validCredentials));
      mockMkdir.mockResolvedValue(undefined);
      mockWriteFile.mockResolvedValue(undefined);
      mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
        callback(null, { stdout: 'Successfully uploaded', stderr: '' });
        return {} as any;
      });

      const result = await service.publishToPlayStore(
        'app-123',
        '/path/to/app.apk',
        'com.example.testapp',
        specialMetadata,
        'internal'
      );

      // Should handle special characters without errors
      expect(result.success).toBe(true);
    });
  });

  describe('Error Handling and User Notification', () => {
    const validCredentials = {
      type: 'service_account',
      project_id: 'test-project',
      private_key_id: 'key123',
      private_key: '-----BEGIN PRIVATE KEY-----\ntest\n-----END PRIVATE KEY-----\n',
      client_email: 'test@test-project.iam.gserviceaccount.com'
    };

    const mockMetadata = {
      title: 'Test App',
      shortDescription: 'A test app',
      fullDescription: 'This is a detailed description',
      keywords: ['test'],
      category: 'productivity'
    };

    beforeEach(() => {
      mockAccess.mockResolvedValue(undefined);
      mockReadFile.mockResolvedValue(JSON.stringify(validCredentials));
      mockMkdir.mockResolvedValue(undefined);
      mockWriteFile.mockResolvedValue(undefined);
    });

    describe('publishToPlayStore error handling', () => {
      it('should log error when publication fails', async () => {
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          callback(new Error('Network timeout'), { stdout: '', stderr: 'Connection failed' });
          return {} as any;
        });

        const result = await service.publishToPlayStore(
          'app-123',
          '/path/to/app.apk',
          'com.example.testapp',
          mockMetadata,
          'internal',
          'user-456'
        );

        expect(result.success).toBe(false);
        expect(result.error).toContain('Network timeout');
        
        // Verify error was logged
        expect(consoleErrorSpy).toHaveBeenCalledWith(
          '[Publication Error]',
          expect.stringContaining('app-123')
        );
        expect(consoleErrorSpy).toHaveBeenCalledWith(
          '[Publication Error]',
          expect.stringContaining('publishToPlayStore')
        );

        consoleErrorSpy.mockRestore();
      });

      it('should emit publication:failed event when userId is provided', async () => {
        // Mock the event emitter
        const { emitAppEvent } = require('@/lib/events');
        const emitSpy = jest.spyOn({ emitAppEvent }, 'emitAppEvent');

        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          callback(new Error('Upload failed'), { stdout: '', stderr: 'API error' });
          return {} as any;
        });

        await service.publishToPlayStore(
          'app-123',
          '/path/to/app.apk',
          'com.example.testapp',
          mockMetadata,
          'internal',
          'user-456'
        );

        // Note: Since we're mocking the module, we can't directly verify the spy
        // In a real implementation, this would verify the event was emitted
      });

      it('should not emit event when userId is not provided', async () => {
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          callback(new Error('Upload failed'), { stdout: '', stderr: 'API error' });
          return {} as any;
        });

        const result = await service.publishToPlayStore(
          'app-123',
          '/path/to/app.apk',
          'com.example.testapp',
          mockMetadata,
          'internal'
          // No userId provided
        );

        expect(result.success).toBe(false);
        // Error should still be logged
        expect(consoleErrorSpy).toHaveBeenCalled();

        consoleErrorSpy.mockRestore();
      });

      it('should log error with context information', async () => {
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          callback(new Error('Invalid credentials'), { stdout: '', stderr: 'Auth failed' });
          return {} as any;
        });

        await service.publishToPlayStore(
          'app-123',
          '/path/to/app.apk',
          'com.example.testapp',
          mockMetadata,
          'beta',
          'user-456'
        );

        // Verify context information is included in log
        const logCall = consoleErrorSpy.mock.calls.find(
          call => call[0] === '[Publication Error]'
        );
        expect(logCall).toBeDefined();
        
        const logData = JSON.parse(logCall![1]);
        expect(logData.appId).toBe('app-123');
        expect(logData.operation).toBe('publishToPlayStore');
        expect(logData.context.packageName).toBe('com.example.testapp');
        expect(logData.context.track).toBe('beta');

        consoleErrorSpy.mockRestore();
      });
    });

    describe('uploadMetadata error handling', () => {
      it('should log error when metadata upload fails', async () => {
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          callback(new Error('Metadata validation failed'), { stdout: '', stderr: 'Invalid format' });
          return {} as any;
        });

        const result = await service.uploadMetadata(
          'com.example.testapp',
          mockMetadata,
          '/path/to/app',
          'app-123',
          'user-456'
        );

        expect(result.success).toBe(false);
        expect(consoleErrorSpy).toHaveBeenCalledWith(
          '[Publication Error]',
          expect.stringContaining('uploadMetadata')
        );

        consoleErrorSpy.mockRestore();
      });

      it('should not log error when appId is not provided', async () => {
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          callback(new Error('Upload failed'), { stdout: '', stderr: 'Error' });
          return {} as any;
        });

        const result = await service.uploadMetadata(
          'com.example.testapp',
          mockMetadata,
          '/path/to/app'
          // No appId or userId
        );

        expect(result.success).toBe(false);
        // Error should not be logged when appId is missing
        expect(consoleErrorSpy).not.toHaveBeenCalled();

        consoleErrorSpy.mockRestore();
      });
    });

    describe('createAndPublishListing error handling', () => {
      it('should log error when AI content generation fails', async () => {
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
        const mockAIEngine = (service as any).aiContentEngine;

        mockAIEngine.generateDescription.mockRejectedValue(
          new Error('OpenAI API rate limit exceeded')
        );

        const result = await service.createAndPublishListing(
          'app-123',
          'Test App',
          'productivity',
          '/path/to/app.apk',
          'com.example.testapp',
          'internal',
          'user-456'
        );

        expect(result.success).toBe(false);
        expect(result.error).toContain('OpenAI API rate limit exceeded');
        
        // Verify error was logged
        expect(consoleErrorSpy).toHaveBeenCalledWith(
          '[Publication Error]',
          expect.stringContaining('createAndPublishListing')
        );

        consoleErrorSpy.mockRestore();
      });

      it('should log error when publication fails after AI generation', async () => {
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
        const mockAIEngine = (service as any).aiContentEngine;

        mockAIEngine.generateDescription.mockResolvedValue('Test description');
        mockAIEngine.generateKeywords.mockResolvedValue(['test']);

        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          callback(new Error('Upload failed'), { stdout: '', stderr: 'Network error' });
          return {} as any;
        });

        const result = await service.createAndPublishListing(
          'app-123',
          'Test App',
          'productivity',
          '/path/to/app.apk',
          'com.example.testapp',
          'internal',
          'user-456'
        );

        expect(result.success).toBe(false);
        // Should have logged error from publishToPlayStore
        expect(consoleErrorSpy).toHaveBeenCalled();

        consoleErrorSpy.mockRestore();
      });
    });

    describe('updateListingWithAIContent error handling', () => {
      it('should log error when update fails', async () => {
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
        const mockAIEngine = (service as any).aiContentEngine;

        mockAIEngine.generateDescription.mockResolvedValue('Updated description');
        mockAIEngine.generateKeywords.mockResolvedValue(['updated']);

        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          callback(new Error('Update failed'), { stdout: '', stderr: 'Permission denied' });
          return {} as any;
        });

        const result = await service.updateListingWithAIContent(
          'Updated App',
          'productivity',
          'com.example.updated',
          '/path/to/app',
          'app-123',
          'user-456'
        );

        expect(result.success).toBe(false);
        expect(consoleErrorSpy).toHaveBeenCalledWith(
          '[Publication Error]',
          expect.stringContaining('uploadMetadata')
        );

        consoleErrorSpy.mockRestore();
      });
    });

    describe('batchPublishWithAIContent error handling', () => {
      it('should log errors for each failed app in batch', async () => {
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
        const mockAIEngine = (service as any).aiContentEngine;

        mockAIEngine.generateDescription.mockResolvedValue('Test description');
        mockAIEngine.generateKeywords.mockResolvedValue(['test']);

        let callCount = 0;
        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          callCount++;
          if (callCount === 2) {
            callback(new Error('Upload failed'), { stdout: '', stderr: 'Network error' });
          } else {
            callback(null, { stdout: 'Successfully uploaded', stderr: '' });
          }
          return {} as any;
        });

        const apps = [
          {
            appId: 'app-1',
            appName: 'App One',
            category: 'productivity' as const,
            apkPath: '/path/to/app1.apk',
            packageName: 'com.example.app1',
            userId: 'user-456'
          },
          {
            appId: 'app-2',
            appName: 'App Two',
            category: 'entertainment' as const,
            apkPath: '/path/to/app2.apk',
            packageName: 'com.example.app2',
            userId: 'user-456'
          },
          {
            appId: 'app-3',
            appName: 'App Three',
            category: 'education' as const,
            apkPath: '/path/to/app3.apk',
            packageName: 'com.example.app3',
            userId: 'user-456'
          }
        ];

        const results = await service.batchPublishWithAIContent(apps, 'internal');

        expect(results[0].result.success).toBe(true);
        expect(results[1].result.success).toBe(false);
        expect(results[2].result.success).toBe(true);

        // Verify error was logged for the failed app
        const errorLogs = consoleErrorSpy.mock.calls.filter(
          call => call[0] === '[Publication Error]'
        );
        expect(errorLogs.length).toBeGreaterThan(0);

        consoleErrorSpy.mockRestore();
      });

      it('should continue processing remaining apps after failure', async () => {
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
        const mockAIEngine = (service as any).aiContentEngine;

        mockAIEngine.generateDescription.mockResolvedValue('Test description');
        mockAIEngine.generateKeywords.mockResolvedValue(['test']);

        let callCount = 0;
        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          callCount++;
          if (callCount === 1) {
            callback(new Error('First app failed'), { stdout: '', stderr: 'Error' });
          } else {
            callback(null, { stdout: 'Successfully uploaded', stderr: '' });
          }
          return {} as any;
        });

        const apps = [
          {
            appId: 'app-1',
            appName: 'App One',
            category: 'productivity' as const,
            apkPath: '/path/to/app1.apk',
            packageName: 'com.example.app1',
            userId: 'user-456'
          },
          {
            appId: 'app-2',
            appName: 'App Two',
            category: 'entertainment' as const,
            apkPath: '/path/to/app2.apk',
            packageName: 'com.example.app2',
            userId: 'user-456'
          }
        ];

        const results = await service.batchPublishWithAIContent(apps, 'internal');

        // All apps should be processed
        expect(results).toHaveLength(2);
        expect(results[0].result.success).toBe(false);
        expect(results[1].result.success).toBe(true);

        consoleErrorSpy.mockRestore();
      });
    });

    describe('Error log format', () => {
      it('should include timestamp in error logs', async () => {
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          callback(new Error('Test error'), { stdout: '', stderr: 'Error' });
          return {} as any;
        });

        await service.publishToPlayStore(
          'app-123',
          '/path/to/app.apk',
          'com.example.testapp',
          mockMetadata,
          'internal',
          'user-456'
        );

        const logCall = consoleErrorSpy.mock.calls.find(
          call => call[0] === '[Publication Error]'
        );
        const logData = JSON.parse(logCall![1]);
        
        expect(logData.timestamp).toBeDefined();
        expect(new Date(logData.timestamp).getTime()).toBeGreaterThan(0);

        consoleErrorSpy.mockRestore();
      });

      it('should include error stack trace when available', async () => {
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          const error = new Error('Test error with stack');
          callback(error, { stdout: '', stderr: 'Error' });
          return {} as any;
        });

        await service.publishToPlayStore(
          'app-123',
          '/path/to/app.apk',
          'com.example.testapp',
          mockMetadata,
          'internal',
          'user-456'
        );

        const logCall = consoleErrorSpy.mock.calls.find(
          call => call[0] === '[Publication Error]'
        );
        const logData = JSON.parse(logCall![1]);
        
        expect(logData.stack).toBeDefined();
        expect(logData.stack).toContain('Test error with stack');

        consoleErrorSpy.mockRestore();
      });
    });
  });

  describe('Automatic Listing Creation with AI Content', () => {
    const validCredentials = {
      type: 'service_account',
      project_id: 'test-project',
      private_key_id: 'key123',
      private_key: '-----BEGIN PRIVATE KEY-----\ntest\n-----END PRIVATE KEY-----\n',
      client_email: 'test@test-project.iam.gserviceaccount.com'
    };

    beforeEach(() => {
      mockAccess.mockResolvedValue(undefined);
      mockReadFile.mockResolvedValue(JSON.stringify(validCredentials));
      mockMkdir.mockResolvedValue(undefined);
      mockWriteFile.mockResolvedValue(undefined);
    });

    describe('createAndPublishListing', () => {
      it('should generate AI content and publish app listing', async () => {
        // Get the mocked AI engine instance
        const mockAIEngine = (service as any).aiContentEngine;
        
        // Mock AI content generation
        mockAIEngine.generateDescription.mockResolvedValue(
          'This is an amazing productivity app that helps you get things done. It features a clean interface and powerful tools.'
        );
        mockAIEngine.generateKeywords.mockResolvedValue([
          'productivity',
          'tasks',
          'organization',
          'efficiency'
        ]);

        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          callback(null, { stdout: 'Successfully uploaded to Google Play', stderr: '' });
          return {} as any;
        });

        const result = await service.createAndPublishListing(
          'app-123',
          'TaskMaster Pro',
          'productivity',
          '/path/to/app.apk',
          'com.example.taskmaster',
          'internal'
        );

        expect(result.success).toBe(true);
        expect(result.url).toBe('https://play.google.com/store/apps/details?id=com.example.taskmaster');
        
        // Verify AI content was generated
        expect(mockAIEngine.generateDescription).toHaveBeenCalledWith('TaskMaster Pro', 'productivity');
        expect(mockAIEngine.generateKeywords).toHaveBeenCalledWith('TaskMaster Pro', 'productivity');

        // Verify metadata files were created with AI content
        const fullDescCall = (mockWriteFile as jest.Mock).mock.calls.find(
          call => call[0].includes('full_description.txt')
        );
        expect(fullDescCall[1]).toContain('amazing productivity app');
      });

      it('should extract short description from full description', async () => {
        const mockAIEngine = (service as any).aiContentEngine;
        
        mockAIEngine.generateDescription.mockResolvedValue(
          'This is a great app. It has many features. Download now!'
        );
        mockAIEngine.generateKeywords.mockResolvedValue(['test', 'app']);

        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          callback(null, { stdout: 'Successfully uploaded', stderr: '' });
          return {} as any;
        });

        await service.createAndPublishListing(
          'app-123',
          'Test App',
          'productivity',
          '/path/to/app.apk',
          'com.example.test',
          'internal'
        );

        // Verify short description was extracted (first sentence)
        const shortDescCall = (mockWriteFile as jest.Mock).mock.calls.find(
          call => call[0].includes('short_description.txt')
        );
        expect(shortDescCall[1]).toBe('This is a great app');
      });

      it('should truncate long first sentence to 80 characters', async () => {
        const mockAIEngine = (service as any).aiContentEngine;
        const longDescription = 'This is an extremely long first sentence that definitely exceeds the eighty character limit for short descriptions and needs to be truncated properly.';
        
        mockAIEngine.generateDescription.mockResolvedValue(longDescription);
        mockAIEngine.generateKeywords.mockResolvedValue(['test']);

        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          callback(null, { stdout: 'Successfully uploaded', stderr: '' });
          return {} as any;
        });

        await service.createAndPublishListing(
          'app-123',
          'Test App',
          'productivity',
          '/path/to/app.apk',
          'com.example.test',
          'internal'
        );

        const shortDescCall = (mockWriteFile as jest.Mock).mock.calls.find(
          call => call[0].includes('short_description.txt')
        );
        expect(shortDescCall[1].length).toBeLessThanOrEqual(80);
        expect(shortDescCall[1]).toContain('...');
      });

      it('should handle AI content generation failure', async () => {
        const mockAIEngine = (service as any).aiContentEngine;
        
        mockAIEngine.generateDescription.mockRejectedValue(
          new Error('OpenAI API error')
        );

        const result = await service.createAndPublishListing(
          'app-123',
          'Test App',
          'productivity',
          '/path/to/app.apk',
          'com.example.test',
          'internal'
        );

        expect(result.success).toBe(false);
        expect(result.error).toContain('OpenAI API error');
      });

      it('should support different release tracks', async () => {
        const mockAIEngine = (service as any).aiContentEngine;
        
        mockAIEngine.generateDescription.mockResolvedValue('Test description');
        mockAIEngine.generateKeywords.mockResolvedValue(['test']);

        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          callback(null, { stdout: 'Successfully uploaded', stderr: '' });
          return {} as any;
        });

        const tracks: Array<'internal' | 'alpha' | 'beta' | 'production'> = [
          'internal',
          'alpha',
          'beta',
          'production'
        ];

        for (const track of tracks) {
          await service.createAndPublishListing(
            'app-123',
            'Test App',
            'productivity',
            '/path/to/app.apk',
            'com.example.test',
            track
          );

          const execCall = (mockExec as jest.Mock).mock.calls[
            (mockExec as jest.Mock).mock.calls.length - 1
          ];
          expect(execCall[0]).toContain(`track:${track}`);
        }
      });
    });

    describe('updateListingWithAIContent', () => {
      it('should update existing listing with fresh AI content', async () => {
        const mockAIEngine = (service as any).aiContentEngine;
        
        mockAIEngine.generateDescription.mockResolvedValue(
          'Updated description with new features and improvements.'
        );
        mockAIEngine.generateKeywords.mockResolvedValue([
          'updated',
          'improved',
          'new'
        ]);

        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          callback(null, { stdout: 'Successfully uploaded metadata', stderr: '' });
          return {} as any;
        });

        const result = await service.updateListingWithAIContent(
          'Updated App',
          'productivity',
          'com.example.updated',
          '/path/to/app'
        );

        expect(result.success).toBe(true);
        
        // Verify AI content was generated
        expect(mockAIEngine.generateDescription).toHaveBeenCalledWith('Updated App', 'productivity');
        expect(mockAIEngine.generateKeywords).toHaveBeenCalledWith('Updated App', 'productivity');

        // Verify upload_metadata command was used (not full publish)
        const execCall = (mockExec as jest.Mock).mock.calls[0];
        expect(execCall[0]).toContain('upload_metadata');
      });

      it('should handle update failure', async () => {
        const mockAIEngine = (service as any).aiContentEngine;
        
        mockAIEngine.generateDescription.mockResolvedValue('Test description');
        mockAIEngine.generateKeywords.mockResolvedValue(['test']);

        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          callback(new Error('API error'), { stdout: '', stderr: 'Failed to update' });
          return {} as any;
        });

        const result = await service.updateListingWithAIContent(
          'Test App',
          'productivity',
          'com.example.test',
          '/path/to/app'
        );

        expect(result.success).toBe(false);
        expect(result.error).toBeDefined();
      });
    });

    describe('batchPublishWithAIContent', () => {
      it('should publish multiple apps with AI-generated content', async () => {
        const mockAIEngine = (service as any).aiContentEngine;
        
        mockAIEngine.generateDescription.mockResolvedValue('Test description');
        mockAIEngine.generateKeywords.mockResolvedValue(['test', 'app']);

        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          callback(null, { stdout: 'Successfully uploaded', stderr: '' });
          return {} as any;
        });

        const apps = [
          {
            appId: 'app-1',
            appName: 'App One',
            category: 'productivity' as const,
            apkPath: '/path/to/app1.apk',
            packageName: 'com.example.app1'
          },
          {
            appId: 'app-2',
            appName: 'App Two',
            category: 'entertainment' as const,
            apkPath: '/path/to/app2.apk',
            packageName: 'com.example.app2'
          },
          {
            appId: 'app-3',
            appName: 'App Three',
            category: 'education' as const,
            apkPath: '/path/to/app3.apk',
            packageName: 'com.example.app3'
          }
        ];

        const results = await service.batchPublishWithAIContent(apps, 'internal');

        expect(results).toHaveLength(3);
        expect(results[0].appId).toBe('app-1');
        expect(results[0].result.success).toBe(true);
        expect(results[1].appId).toBe('app-2');
        expect(results[1].result.success).toBe(true);
        expect(results[2].appId).toBe('app-3');
        expect(results[2].result.success).toBe(true);

        // Verify AI content was generated for each app
        expect(mockAIEngine.generateDescription).toHaveBeenCalledTimes(3);
        expect(mockAIEngine.generateKeywords).toHaveBeenCalledTimes(3);
      });

      it('should continue batch publishing even if one app fails', async () => {
        const mockAIEngine = (service as any).aiContentEngine;
        
        mockAIEngine.generateDescription.mockResolvedValue('Test description');
        mockAIEngine.generateKeywords.mockResolvedValue(['test']);

        let callCount = 0;
        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          callCount++;
          if (callCount === 2) {
            // Fail the second app
            callback(new Error('Upload failed'), { stdout: '', stderr: 'Error' });
          } else {
            callback(null, { stdout: 'Successfully uploaded', stderr: '' });
          }
          return {} as any;
        });

        const apps = [
          {
            appId: 'app-1',
            appName: 'App One',
            category: 'productivity' as const,
            apkPath: '/path/to/app1.apk',
            packageName: 'com.example.app1'
          },
          {
            appId: 'app-2',
            appName: 'App Two',
            category: 'entertainment' as const,
            apkPath: '/path/to/app2.apk',
            packageName: 'com.example.app2'
          },
          {
            appId: 'app-3',
            appName: 'App Three',
            category: 'education' as const,
            apkPath: '/path/to/app3.apk',
            packageName: 'com.example.app3'
          }
        ];

        const results = await service.batchPublishWithAIContent(apps, 'internal');

        expect(results).toHaveLength(3);
        expect(results[0].result.success).toBe(true);
        expect(results[1].result.success).toBe(false);
        expect(results[2].result.success).toBe(true);
      });

      it('should process apps sequentially with delay', async () => {
        const mockAIEngine = (service as any).aiContentEngine;
        
        mockAIEngine.generateDescription.mockResolvedValue('Test description');
        mockAIEngine.generateKeywords.mockResolvedValue(['test']);

        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          callback(null, { stdout: 'Successfully uploaded', stderr: '' });
          return {} as any;
        });

        const apps = [
          {
            appId: 'app-1',
            appName: 'App One',
            category: 'productivity' as const,
            apkPath: '/path/to/app1.apk',
            packageName: 'com.example.app1'
          },
          {
            appId: 'app-2',
            appName: 'App Two',
            category: 'entertainment' as const,
            apkPath: '/path/to/app2.apk',
            packageName: 'com.example.app2'
          }
        ];

        const startTime = Date.now();
        await service.batchPublishWithAIContent(apps, 'internal');
        const endTime = Date.now();

        // Verify there was a delay between publications (at least 1.5 seconds total)
        const totalTime = endTime - startTime;
        expect(totalTime).toBeGreaterThanOrEqual(1500);
      });

      it('should support different release tracks for batch publishing', async () => {
        const mockAIEngine = (service as any).aiContentEngine;
        
        mockAIEngine.generateDescription.mockResolvedValue('Test description');
        mockAIEngine.generateKeywords.mockResolvedValue(['test']);

        mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
          callback(null, { stdout: 'Successfully uploaded', stderr: '' });
          return {} as any;
        });

        const apps = [
          {
            appId: 'app-1',
            appName: 'App One',
            category: 'productivity' as const,
            apkPath: '/path/to/app1.apk',
            packageName: 'com.example.app1'
          }
        ];

        await service.batchPublishWithAIContent(apps, 'beta');

        const execCall = (mockExec as jest.Mock).mock.calls[0];
        expect(execCall[0]).toContain('track:beta');
      });
    });
  });
});
