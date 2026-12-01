import { CreateBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { config } from 'dotenv';

if (process.argv.includes('--help')) {
  console.log('Usage: node scripts/dev/create-local-bucket.mjs [--help]');
  console.log('Creates OBJECT_STORAGE_BUCKET on loopback MinIO using .env in the current directory.');
  process.exit(0);
}

config({ quiet: true });

async function createLocalBucket() {
  const endpoint = new URL(process.env.OBJECT_STORAGE_ENDPOINT ?? 'http://localhost:9000');
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname);
  if (!loopback || !['http:', 'https:'].includes(endpoint.protocol) || endpoint.username || endpoint.password) {
    throw new Error('OBJECT_STORAGE_ENDPOINT must be an HTTP(S) loopback address without credentials.');
  }
  const region = process.env.OBJECT_STORAGE_REGION ?? 'us-east-1';
  const bucket = process.env.OBJECT_STORAGE_BUCKET ?? 'software-license-files';
  const accessKeyId = process.env.OBJECT_STORAGE_ACCESS_KEY_ID;
  const secretAccessKey = process.env.OBJECT_STORAGE_SECRET_ACCESS_KEY;
  if (!accessKeyId || !secretAccessKey) {
    throw new Error('Set OBJECT_STORAGE_ACCESS_KEY_ID and OBJECT_STORAGE_SECRET_ACCESS_KEY.');
  }

  const client = new S3Client({
    endpoint: endpoint.href,
    region,
    forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey },
  });
  try {
    await client.send(
      new CreateBucketCommand({
        Bucket: bucket,
        ...(region === 'us-east-1' ? {} : { CreateBucketConfiguration: { LocationConstraint: region } }),
      }),
    );
    console.log(`Created local bucket ${bucket}.`);
  } catch (error) {
    if (error?.name === 'BucketAlreadyOwnedByYou') {
      console.log(`Local bucket ${bucket} already exists.`);
      return;
    }
    throw new Error(`Could not create the local bucket (${error?.name ?? 'unknown error'}).`);
  } finally {
    client.destroy();
  }
}

try {
  await createLocalBucket();
} catch (error) {
  console.error(
    error instanceof Error && error.name !== 'TypeError' ? error.message : 'Invalid local bucket configuration.',
  );
  process.exitCode = 1;
}
