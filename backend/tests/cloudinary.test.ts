import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isCloudinaryConfigured,
  generateUploadSignature,
  getProtectedAssetUrl,
  getPublicAssetUrl,
  CloudinaryCredentials,
} from '../src/services/cloudinary.service';

const mockCredentials: CloudinaryCredentials = {
  cloudName: 'test-av-hostel-cloud',
  apiKey: '123456789012345',
  apiSecret: 'secret_test_key_abcdef123456789',
};

describe('Cloudinary Service & Signature Foundation', () => {
  describe('Configuration & Credential Validation', () => {
    it('should return false for isCloudinaryConfigured when credentials are missing', () => {
      const result = isCloudinaryConfigured({
        cloudName: '',
        apiKey: '',
        apiSecret: '',
      });
      assert.equal(result, false);
    });

    it('should return true for isCloudinaryConfigured when credentials are provided', () => {
      const result = isCloudinaryConfigured(mockCredentials);
      assert.equal(result, true);
    });

    it('should throw an error if generateUploadSignature is called without credentials', () => {
      assert.throws(
        () => {
          generateUploadSignature(
            { folder: 'properties' },
            { cloudName: '', apiKey: '', apiSecret: '' }
          );
        },
        /Cloudinary is not configured/
      );
    });
  });

  describe('Signed Upload Parameters Generation', () => {
    it('should generate valid signed upload parameters with deterministic signature', () => {
      const fixedTimestamp = 1700000000;
      const result = generateUploadSignature(
        {
          folder: 'av-hostel/properties',
          resourceType: 'image',
          accessMode: 'public',
          timestamp: fixedTimestamp,
          tags: ['property', 'exterior'],
          allowedFormats: ['jpg', 'png', 'webp'],
        },
        mockCredentials
      );

      assert.ok(result.signature);
      assert.equal(typeof result.signature, 'string');
      assert.equal(result.timestamp, fixedTimestamp);
      assert.equal(result.apiKey, mockCredentials.apiKey);
      assert.equal(result.cloudName, mockCredentials.cloudName);
      assert.equal(result.folder, 'av-hostel/properties');
      assert.equal(result.resourceType, 'image');
      assert.equal(result.accessMode, 'public');
      assert.equal(result.tags, 'property,exterior');
      assert.equal(result.allowedFormats, 'jpg,png,webp');
    });

    it('should include type: authenticated in signed parameters for private documents', () => {
      const fixedTimestamp = 1700000000;
      const result = generateUploadSignature(
        {
          folder: 'av-hostel/documents/kyc',
          resourceType: 'raw',
          accessMode: 'authenticated',
          timestamp: fixedTimestamp,
        },
        mockCredentials
      );

      assert.ok(result.signature);
      assert.equal(result.accessMode, 'authenticated');
      assert.equal(result.resourceType, 'raw');
      assert.equal(result.folder, 'av-hostel/documents/kyc');
    });

    it('should reject empty or missing folder with a validation error', () => {
      assert.throws(
        () => {
          generateUploadSignature({ folder: '   ' }, mockCredentials);
        },
        /Upload folder is required/
      );
    });
  });

  describe('Security & Secret-Handling Safeguards', () => {
    it('should NEVER expose apiSecret in the generated signature result object', () => {
      const result = generateUploadSignature(
        { folder: 'av-hostel/properties' },
        mockCredentials
      );

      // Verify apiSecret is not present in properties or keys
      assert.equal(Object.prototype.hasOwnProperty.call(result, 'apiSecret'), false);
      assert.equal((result as any).apiSecret, undefined);

      // Verify JSON serialization does not contain the secret string
      const jsonString = JSON.stringify(result);
      assert.equal(jsonString.includes(mockCredentials.apiSecret), false);
    });
  });

  describe('Public vs Protected Delivery Distinction', () => {
    it('should generate a public delivery URL with upload type and auto optimization', () => {
      const url = getPublicAssetUrl('properties/room-exterior-01', undefined, mockCredentials);

      assert.ok(url.startsWith('https://res.cloudinary.com/test-av-hostel-cloud/image/upload/'));
      assert.ok(url.includes('properties/room-exterior-01'));
      assert.ok(url.includes('f_auto') || url.includes('q_auto'));
    });

    it('should generate a protected signed delivery URL with authenticated type and signature token', () => {
      const url = getProtectedAssetUrl(
        'documents/kyc-id-proof-01',
        { resourceType: 'raw', format: 'pdf' },
        mockCredentials
      );

      // Must be authenticated delivery
      assert.ok(url.startsWith('https://res.cloudinary.com/test-av-hostel-cloud/raw/authenticated/'));
      // Must contain a cryptographic URL signature token (s--...--)
      assert.ok(url.includes('/s--'));
      assert.ok(url.includes('documents/kyc-id-proof-01.pdf'));
    });

    it('should generate a short-lived expirable download URL when expiresInSeconds is provided (SRS §7.7)', () => {
      const url = getProtectedAssetUrl(
        'documents/kyc-id-proof-02',
        { resourceType: 'raw', format: 'pdf', expiresInSeconds: 1800 },
        mockCredentials
      );

      // Must use Cloudinary private download API
      assert.ok(url.includes('/download?'));
      assert.ok(url.includes('type=authenticated'));
      assert.ok(url.includes('expires_at='));
      assert.ok(url.includes('signature='));
      assert.ok(url.includes('api_key=123456789012345'));
      // Secret must NEVER appear in the URL
      assert.equal(url.includes(mockCredentials.apiSecret), false);
    });

    it('should reject missing publicId for protected and public URL generators', () => {
      assert.throws(
        () => getProtectedAssetUrl('', undefined, mockCredentials),
        /Asset publicId is required/
      );
      assert.throws(
        () => getPublicAssetUrl('   ', undefined, mockCredentials),
        /Asset publicId is required/
      );
    });
  });
});
