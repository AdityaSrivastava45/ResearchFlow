import { CreateBucketCommand, HeadBucketCommand, S3Client } from '@aws-sdk/client-s3';

const {
  S3_ENDPOINT: endpoint,
  S3_REGION: region,
  S3_BUCKET: bucket,
  S3_ACCESS_KEY_ID: accessKeyId,
  S3_SECRET_ACCESS_KEY: secretAccessKey,
} = process.env;

if (!endpoint || !region || !bucket || !accessKeyId || !secretAccessKey) {
  throw new Error('Missing S3 environment configuration');
}

const client = new S3Client({
  endpoint,
  region,
  forcePathStyle: true,
  credentials: { accessKeyId, secretAccessKey },
});

try {
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }));
    process.stdout.write(`Bucket ${bucket} already exists\n`);
  } catch (error) {
    process.stdout.write(
      `HeadBucket failed (${error instanceof Error ? error.message : String(error)}); creating bucket\n`,
    );
    await client.send(new CreateBucketCommand({ Bucket: bucket }));
    process.stdout.write(`Created private bucket ${bucket}\n`);
  }
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stdout.write(`::error::S3 bucket init failed: ${message}\n`);
  throw error;
}
