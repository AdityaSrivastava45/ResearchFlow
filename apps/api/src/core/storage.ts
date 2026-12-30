import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { LIMITS } from '@researchflow/shared';
import type { AppConfig } from './config.js';

/** Private S3-compatible client (RustFS locally, Cloudflare R2 in production). */
export function createS3Client(config: AppConfig): S3Client {
  return new S3Client({
    endpoint: config.s3Endpoint,
    region: config.s3Region,
    forcePathStyle: true,
    credentials: {
      accessKeyId: config.s3AccessKeyId,
      secretAccessKey: config.s3SecretAccessKey,
    },
  });
}

/** SEC-011: 60-second signed download URLs are produced by the file service (T-301). */
export function presignDownload(
  client: S3Client,
  bucket: string,
  key: string,
  downloadFileName: string,
): Promise<string> {
  const safeName = downloadFileName.replace(/[\r\n"\\]/g, '_');
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentDisposition: `attachment; filename="${safeName}"`,
      ResponseContentType: 'application/octet-stream',
    }),
    { expiresIn: LIMITS.api.signedUrlTtlSeconds },
  );
}
