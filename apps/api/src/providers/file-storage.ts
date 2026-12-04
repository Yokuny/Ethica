import {
  CopyObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  NoSuchKey,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { fromTemporaryCredentials } from '@aws-sdk/credential-providers';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

// Tenant files in a private S3-compatible bucket (AD-120): RustFS in local docker, S3 in production.
// Nothing is public. Every key starts with tenants/<tenantId>/ (AD-146).
// With roleArn (production, AD-202) each tenant gets its own client on a role session tagged with its
// tenantId, so AWS itself only lets that client reach tenants/<tenantId>/ — signed links included,
// since they carry that session's token (AD-334).
export type FileStorage = {
  put: (key: string, body: Buffer, contentType: string) => Promise<void>;
  get: (key: string) => Promise<Buffer | null>;
  remove: (key: string) => Promise<void>;
  // Everything under a folder (`tenants/<tenantId>/cases/<caseId>/`, AD-340), in one go.
  removeFolder: (prefix: string) => Promise<void>;
  // Same tenant, same stored type (AD-340: the inspection follows its appointment to another service).
  move: (from: string, to: string) => Promise<void>;
  // PUT link that only accepts exactly this type and size.
  signUpload: (
    key: string,
    contentType: string,
    bytes: number,
  ) => Promise<{ url: string; headers: Record<string, string> }>;
  // GET link; with a name, the browser saves the file under it.
  signDownload: (key: string, name?: string) => Promise<string>;
  // First bytes, real size and stored type, to check an upload; null when the file is not there.
  peek: (key: string) => Promise<{ bytes: number; contentType: string; head: Buffer } | null>;
};

export const SIGNED_LINK_SECONDS = 15 * 60;
const PEEK_BYTES = 16;
const MAX_TENANT_CLIENTS = 100;

const TENANT_KEY = /^tenants\/([^/]+)\//;

const attachmentName = (name: string) => {
  const ascii = name.normalize('NFD').replace(/[^\x20-\x7e]|["\\]/g, '');
  return `attachment; filename="${ascii || 'file'}"; filename*=UTF-8''${encodeURIComponent(name)}`;
};

export const createS3FileStorage = (config: {
  endpoint?: string;
  region: string;
  bucket: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  roleArn?: string;
}): FileStorage => {
  const { roleArn, region } = config;
  const Bucket = config.bucket;
  const credentials =
    config.accessKeyId && config.secretAccessKey
      ? { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey }
      : undefined;
  // Custom endpoint (RustFS) uses the bucket in the path, not the subdomain. Checksum only when S3 requires it:
  // otherwise the upload link carries the CRC32 of an empty body and the bucket refuses the real file.
  const clientConfig = {
    region,
    requestChecksumCalculation: 'WHEN_REQUIRED' as const,
    ...(config.endpoint ? { endpoint: config.endpoint, forcePathStyle: true } : {}),
  };
  const sharedClient = new S3Client({ ...clientConfig, ...(credentials ? { credentials } : {}) });
  // Insertion order = use order: each read moves the tenant to the end, the first one is the least used (AD-336).
  const tenantClients = new Map<string, S3Client>();

  const tenantOf = (key: string): string => {
    const tenantId = TENANT_KEY.exec(key)?.[1];
    if (!tenantId) throw new Error(`File key outside a tenant folder: ${key}`);
    return tenantId;
  };

  const dropClient = (tenantId: string) => {
    tenantClients.get(tenantId)?.destroy();
    tenantClients.delete(tenantId);
  };

  const clientFor = (key: string): S3Client => {
    const tenantId = tenantOf(key);
    if (!roleArn) return sharedClient;
    let client = tenantClients.get(tenantId);
    if (client) {
      tenantClients.delete(tenantId);
    } else {
      // The SDK caches the temporary credentials and renews them before they expire (1 hour).
      client = new S3Client({
        ...clientConfig,
        credentials: fromTemporaryCredentials({
          masterCredentials: credentials,
          clientConfig: { region },
          params: {
            RoleArn: roleArn,
            RoleSessionName: `tenant-${tenantId}`,
            Tags: [{ Key: 'tenantId', Value: tenantId }],
          },
        }),
      });
      const oldest = tenantClients.keys().next();
      if (!oldest.done && tenantClients.size >= MAX_TENANT_CLIENTS) dropClient(oldest.value);
    }
    tenantClients.set(tenantId, client);
    return client;
  };

  // A signed link dies with the session that signed it: sign only with a session that outlives the link.
  const signingClientFor = async (key: string): Promise<S3Client> => {
    const client = clientFor(key);
    if (!roleArn) return client;
    const { expiration } = await client.config.credentials();
    if (!expiration || expiration.getTime() - Date.now() >= SIGNED_LINK_SECONDS * 1000) return client;
    dropClient(tenantOf(key));
    return clientFor(key);
  };

  return {
    put: async (key, body, contentType) => {
      await clientFor(key).send(new PutObjectCommand({ Bucket, Key: key, Body: body, ContentType: contentType }));
    },
    get: async (key) => {
      try {
        const result = await clientFor(key).send(new GetObjectCommand({ Bucket, Key: key }));
        return result.Body ? Buffer.from(await result.Body.transformToByteArray()) : null;
      } catch (error) {
        if (error instanceof NoSuchKey) return null;
        throw error;
      }
    },
    remove: async (key) => {
      await clientFor(key).send(new DeleteObjectCommand({ Bucket, Key: key }));
    },
    removeFolder: async (prefix) => {
      if (!prefix.endsWith('/')) throw new Error(`Folder without a trailing slash: ${prefix}`);
      const client = clientFor(prefix);
      let ContinuationToken: string | undefined;
      do {
        // Up to 1000 keys per page, the most DeleteObjects takes.
        const page = await client.send(new ListObjectsV2Command({ Bucket, Prefix: prefix, ContinuationToken }));
        const keys = (page.Contents ?? []).flatMap((item) => (item.Key ? [{ Key: item.Key }] : []));
        if (keys.length)
          await client.send(new DeleteObjectsCommand({ Bucket, Delete: { Objects: keys, Quiet: true } }));
        ContinuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
      } while (ContinuationToken);
    },
    move: async (from, to) => {
      if (tenantOf(from) !== tenantOf(to)) throw new Error(`Move across tenants: ${from} -> ${to}`);
      const client = clientFor(from);
      await client.send(new CopyObjectCommand({ Bucket, Key: to, CopySource: encodeURI(`${Bucket}/${from}`) }));
      await client.send(new DeleteObjectCommand({ Bucket, Key: from }));
    },
    signUpload: async (key, contentType, bytes) => {
      const command = new PutObjectCommand({ Bucket, Key: key, ContentType: contentType, ContentLength: bytes });
      // Without signableHeaders the presigner leaves content-type out of the signature (AD-334).
      const url = await getSignedUrl(await signingClientFor(key), command, {
        expiresIn: SIGNED_LINK_SECONDS,
        signableHeaders: new Set(['content-type', 'content-length']),
      });
      return { url, headers: { 'Content-Type': contentType } };
    },
    signDownload: async (key, name) => {
      const command = new GetObjectCommand({
        Bucket,
        Key: key,
        ...(name ? { ResponseContentDisposition: attachmentName(name) } : {}),
      });
      return getSignedUrl(await signingClientFor(key), command, { expiresIn: SIGNED_LINK_SECONDS });
    },
    peek: async (key) => {
      try {
        const result = await clientFor(key).send(
          new GetObjectCommand({ Bucket, Key: key, Range: `bytes=0-${PEEK_BYTES - 1}` }),
        );
        // ContentRange: "bytes 0-15/<total>"; an empty file has no range.
        const total = Number(result.ContentRange?.split('/')[1] ?? result.ContentLength ?? 0);
        const head = result.Body ? Buffer.from(await result.Body.transformToByteArray()) : Buffer.alloc(0);
        return { bytes: total, contentType: result.ContentType ?? '', head };
      } catch (error) {
        if (error instanceof NoSuchKey) return null;
        throw error;
      }
    },
  };
};
