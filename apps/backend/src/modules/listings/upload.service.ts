import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';
import { randomUUID } from 'crypto';

export interface ImageUploadFile {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
}

export interface UploadedImage {
  secureUrl: string;
  publicId: string;
}

export interface VerificationDocumentFile extends ImageUploadFile {
  fieldname: string;
}

export interface UploadedVerificationDocument {
  documentType: string;
  publicId: string;
  resourceType: 'image' | 'raw' | 'video';
  format: string;
  mimeType: string;
}

@Injectable()
export class UploadService {
  private configured = false;

  async uploadToCloudinary(file: ImageUploadFile): Promise<UploadedImage> {
    if (!file?.buffer?.length) {
      throw new ServiceUnavailableException('Uploaded image is empty');
    }

    this.configureCloudinary();

    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: 'rentra/properties',
          resource_type: 'image',
          filename_override: file.originalname,
          eager: [
            {
              width: 1600,
              height: 1600,
              crop: 'limit',
              quality: 'auto',
              fetch_format: 'auto',
            },
          ],
          eager_async: true,
        },
        (error, result) => {
          if (error || !result) {
            reject(
              new ServiceUnavailableException(
                'Cloudinary could not upload the image',
              ),
            );
            return;
          }
          resolve({ secureUrl: result.secure_url, publicId: result.public_id });
        },
      );
      uploadStream.end(file.buffer);
    });
  }

  async deleteFromCloudinary(publicId: string) {
    this.configureCloudinary();
    const rawResult: unknown = await cloudinary.uploader.destroy(publicId, {
      resource_type: 'image',
      invalidate: true,
    });
    const result =
      typeof rawResult === 'object' &&
      rawResult !== null &&
      'result' in rawResult
        ? (rawResult as { result?: unknown }).result
        : undefined;
    if (result !== 'ok' && result !== 'not found') {
      throw new ServiceUnavailableException(
        'Cloudinary could not delete the image',
      );
    }
  }

  async uploadVerificationDocument(
    userId: string,
    documentType: string,
    file: VerificationDocumentFile,
  ): Promise<UploadedVerificationDocument> {
    this.assertVerificationFile(file);
    this.configureCloudinary();

    const resourceType =
      file.mimetype === 'application/pdf'
        ? 'raw'
        : file.mimetype === 'video/mp4'
          ? 'video'
          : 'image';
    const publicId = `rentra/verification/${userId}/${randomUUID()}`;
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          public_id: publicId,
          resource_type: resourceType,
          type: 'authenticated',
          overwrite: false,
          unique_filename: false,
          use_filename: false,
        },
        (error, result) => {
          if (error || !result) {
            reject(
              new ServiceUnavailableException(
                'Cloudinary could not securely upload the verification document',
              ),
            );
            return;
          }
          resolve({
            documentType,
            publicId: result.public_id,
            resourceType,
            format:
              result.format ||
              (resourceType === 'raw'
                ? 'pdf'
                : resourceType === 'video'
                  ? 'mp4'
                  : file.mimetype.split('/')[1] || 'bin'),
            mimeType: file.mimetype,
          });
        },
      );
      uploadStream.end(file.buffer);
    });
  }

  async deleteVerificationDocument(document: UploadedVerificationDocument) {
    this.configureCloudinary();
    await cloudinary.uploader.destroy(document.publicId, {
      resource_type: document.resourceType,
      type: 'authenticated',
      invalidate: true,
    });
  }

  createVerificationDocumentUrl(
    document: UploadedVerificationDocument,
    expiresAt: number,
  ) {
    this.configureCloudinary();
    return cloudinary.utils.private_download_url(
      document.publicId,
      document.format,
      {
        resource_type: document.resourceType,
        type: 'authenticated',
        expires_at: expiresAt,
        attachment: false,
      },
    );
  }

  private assertVerificationFile(file: VerificationDocumentFile) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('Uploaded document is empty');
    }
    const isVideo = file.fieldname === 'IDENTITY_VIDEO';
    const maxBytes = isVideo ? 100 * 1024 * 1024 : 5 * 1024 * 1024;
    if (file.buffer.length > maxBytes) {
      throw new BadRequestException(
        isVideo
          ? 'The verification video must be 100 MB or smaller'
          : 'Verification documents must be 5 MB or smaller',
      );
    }

    if (isVideo) {
      if (file.mimetype !== 'video/mp4') {
        throw new BadRequestException('The identity video must be an MP4 file');
      }
      return;
    }

    const isJpeg =
      file.mimetype === 'image/jpeg' &&
      file.buffer[0] === 0xff &&
      file.buffer[1] === 0xd8 &&
      file.buffer[2] === 0xff;
    const isPng =
      file.mimetype === 'image/png' &&
      file.buffer
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const isWebp =
      file.mimetype === 'image/webp' &&
      file.buffer.toString('ascii', 0, 4) === 'RIFF' &&
      file.buffer.toString('ascii', 8, 12) === 'WEBP';
    const isPdf =
      file.mimetype === 'application/pdf' &&
      file.buffer.subarray(0, 5).toString('ascii') === '%PDF-';
    if (!isJpeg && !isPng && !isWebp && !isPdf) {
      throw new BadRequestException(
        'Only valid JPG, PNG, WebP images and PDF documents are accepted',
      );
    }
  }

  private configureCloudinary() {
    if (this.configured) return;

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    if (!cloudName || !apiKey || !apiSecret) {
      throw new ServiceUnavailableException(
        'Cloudinary credentials are not configured',
      );
    }

    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
    });
    this.configured = true;
  }
}
