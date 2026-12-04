import { NoSuchKey, S3Client } from '@aws-sdk/client-s3';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createS3FileStorage } from './file-storage.js';

const roleSessions = vi.hoisted(() => [] as unknown[]);
// Minutes left on each new role session; the next session falls back to 60.
const sessionMinutes = vi.hoisted(() => [] as number[]);
vi.mock('@aws-sdk/credential-providers', () => ({
  fromTemporaryCredentials: (options: unknown) => {
    roleSessions.push(options);
    const expiration = new Date(Date.now() + (sessionMinutes.shift() ?? 60) * 60_000);
    return async () => ({ accessKeyId: 'temp', secretAccessKey: 'temp', sessionToken: 'token', expiration });
  },
}));

const base = { region: 'sa-east-1', bucket: 'files', accessKeyId: 'key', secretAccessKey: 'secret' };
const roleArn = 'arn:aws:iam::123456789012:role/files-tenant';

describe('createS3FileStorage', () => {
  beforeEach(() => {
    roleSessions.length = 0;
    sessionMinutes.length = 0;
    vi.spyOn(S3Client.prototype, 'send').mockResolvedValue({} as never);
  });
  afterEach(() => vi.restoreAllMocks());

  it('recusa chave fora da pasta de um escritório, sem chamar o S3', async () => {
    const storage = createS3FileStorage({ ...base, roleArn });
    await expect(storage.put('logo.png', Buffer.from('x'), 'image/png')).rejects.toThrow('outside a tenant folder');
    await expect(storage.get('tenants//logo.png')).rejects.toThrow('outside a tenant folder');
    expect(S3Client.prototype.send).not.toHaveBeenCalled();
  });

  it('com papel, assume uma sessão por escritório, etiquetada com o escritório da chave', async () => {
    const storage = createS3FileStorage({ ...base, roleArn });
    await storage.put('tenants/t1/cases/c1/attachments/a.pdf', Buffer.from('x'), 'application/pdf');
    await storage.remove('tenants/t1/cases/c1/attachments/a.pdf');
    await storage.put('tenants/t2/office/logo/1.png', Buffer.from('x'), 'image/png');

    expect(roleSessions).toEqual([
      expect.objectContaining({
        masterCredentials: { accessKeyId: 'key', secretAccessKey: 'secret' },
        params: { RoleArn: roleArn, RoleSessionName: 'tenant-t1', Tags: [{ Key: 'tenantId', Value: 't1' }] },
      }),
      expect.objectContaining({
        params: { RoleArn: roleArn, RoleSessionName: 'tenant-t2', Tags: [{ Key: 'tenantId', Value: 't2' }] },
      }),
    ]);
    expect(S3Client.prototype.send).toHaveBeenCalledTimes(3);
  });

  it('sem papel (RustFS local), usa a chave direto e não assume sessão', async () => {
    const storage = createS3FileStorage({ ...base, endpoint: 'http://localhost:19000' });
    await storage.put('tenants/t1/office/logo/1.png', Buffer.from('x'), 'image/png');
    expect(roleSessions).toEqual([]);
    expect(S3Client.prototype.send).toHaveBeenCalledTimes(1);
  });

  it('passou de 100 escritórios, descarta o cliente menos usado e recria quando ele volta', async () => {
    const destroy = vi.spyOn(S3Client.prototype, 'destroy');
    const storage = createS3FileStorage({ ...base, roleArn });
    for (let i = 0; i < 100; i++) await storage.remove(`tenants/t${i}/a.pdf`);
    await storage.remove('tenants/t0/a.pdf'); // t0 volta a ser usado: t1 passa a ser o menos usado
    await storage.remove('tenants/t100/a.pdf');
    expect(destroy).toHaveBeenCalledTimes(1);
    expect(roleSessions).toHaveLength(101);

    await storage.remove('tenants/t0/a.pdf');
    expect(roleSessions).toHaveLength(101);
    await storage.remove('tenants/t1/a.pdf');
    expect(roleSessions).toHaveLength(102);
  });

  it('link de envio assina tipo e tamanho e vale 15 minutos', async () => {
    const storage = createS3FileStorage({ ...base, endpoint: 'http://localhost:19000' });
    const { url, headers } = await storage.signUpload('tenants/t1/cases/c1/attachments/a.pdf', 'application/pdf', 1234);
    const link = new URL(url);
    expect(link.pathname).toBe('/files/tenants/t1/cases/c1/attachments/a.pdf');
    expect(link.searchParams.get('X-Amz-Expires')).toBe('900');
    expect(link.searchParams.get('X-Amz-SignedHeaders')?.split(';')).toEqual(
      expect.arrayContaining(['content-length', 'content-type', 'host']),
    );
    expect([...link.searchParams.keys()].some((name) => name.toLowerCase().startsWith('x-amz-checksum'))).toBe(false);
    expect(headers).toEqual({ 'Content-Type': 'application/pdf' });
  });

  it('link de download leva o nome do arquivo em UTF-8', async () => {
    const storage = createS3FileStorage({ ...base, endpoint: 'http://localhost:19000' });
    const link = new URL(await storage.signDownload('tenants/t1/a.pdf', 'Laudo técnico "final".pdf'));
    expect(link.searchParams.get('response-content-disposition')).toBe(
      `attachment; filename="Laudo tecnico final.pdf"; filename*=UTF-8''${encodeURIComponent('Laudo técnico "final".pdf')}`,
    );
    expect(
      new URL(await storage.signDownload('tenants/t1/a.jpg')).searchParams.has('response-content-disposition'),
    ).toBe(false);
  });

  it('não assina com sessão que vence antes do link: troca a sessão do escritório', async () => {
    sessionMinutes.push(10);
    const destroy = vi.spyOn(S3Client.prototype, 'destroy');
    const storage = createS3FileStorage({ ...base, roleArn });
    const url = await storage.signDownload('tenants/t1/a.pdf');
    expect(roleSessions).toHaveLength(2);
    expect(destroy).toHaveBeenCalledTimes(1);
    expect(new URL(url).searchParams.get('X-Amz-Security-Token')).toBe('token');

    await storage.signDownload('tenants/t1/a.pdf');
    expect(roleSessions).toHaveLength(2);
  });

  it('peek lê só o começo e devolve o tamanho total e o tipo guardado', async () => {
    const send = vi.spyOn(S3Client.prototype, 'send').mockResolvedValue({
      ContentRange: 'bytes 0-15/52000',
      ContentLength: 16,
      ContentType: 'application/pdf',
      Body: { transformToByteArray: async () => new Uint8Array(Buffer.from('%PDF-1.7 abcdefg')) },
    } as never);
    const storage = createS3FileStorage({ ...base, endpoint: 'http://localhost:19000' });
    const file = await storage.peek('tenants/t1/a.pdf');
    expect(file).toEqual({ bytes: 52000, contentType: 'application/pdf', head: Buffer.from('%PDF-1.7 abcdefg') });
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ input: expect.objectContaining({ Range: 'bytes=0-15' }) }),
    );
  });

  it('peek devolve null quando o arquivo não chegou ao bucket', async () => {
    vi.spyOn(S3Client.prototype, 'send').mockRejectedValue(new NoSuchKey({ message: 'missing', $metadata: {} }));
    const storage = createS3FileStorage({ ...base, endpoint: 'http://localhost:19000' });
    expect(await storage.peek('tenants/t1/a.pdf')).toBeNull();
  });

  it('removeFolder apaga a pasta página por página, em lotes', async () => {
    const send = vi
      .spyOn(S3Client.prototype, 'send')
      .mockResolvedValueOnce({
        Contents: [{ Key: 'tenants/t1/cases/c1/a' }],
        IsTruncated: true,
        NextContinuationToken: 'n',
      } as never)
      .mockResolvedValueOnce({} as never)
      .mockResolvedValueOnce({ Contents: [{ Key: 'tenants/t1/cases/c1/b' }], IsTruncated: false } as never)
      .mockResolvedValueOnce({} as never);
    const storage = createS3FileStorage({ ...base, endpoint: 'http://localhost:19000' });
    await storage.removeFolder('tenants/t1/cases/c1/');
    const inputs = send.mock.calls.map(([command]) => (command as { input: unknown }).input);
    expect(inputs).toEqual([
      { Bucket: 'files', Prefix: 'tenants/t1/cases/c1/', ContinuationToken: undefined },
      { Bucket: 'files', Delete: { Objects: [{ Key: 'tenants/t1/cases/c1/a' }], Quiet: true } },
      { Bucket: 'files', Prefix: 'tenants/t1/cases/c1/', ContinuationToken: 'n' },
      { Bucket: 'files', Delete: { Objects: [{ Key: 'tenants/t1/cases/c1/b' }], Quiet: true } },
    ]);
    await expect(storage.removeFolder('tenants/t1/cases/c1')).rejects.toThrow('trailing slash');
  });

  it('move copia e apaga a origem, só dentro do mesmo escritório', async () => {
    const send = vi.spyOn(S3Client.prototype, 'send').mockResolvedValue({} as never);
    const storage = createS3FileStorage({ ...base, endpoint: 'http://localhost:19000' });
    await storage.move('tenants/t1/cases/c1/x', 'tenants/t1/cases/c2/x');
    expect(send.mock.calls.map(([command]) => (command as { input: unknown }).input)).toEqual([
      { Bucket: 'files', Key: 'tenants/t1/cases/c2/x', CopySource: 'files/tenants/t1/cases/c1/x' },
      { Bucket: 'files', Key: 'tenants/t1/cases/c1/x' },
    ]);
    await expect(storage.move('tenants/t1/a', 'tenants/t2/a')).rejects.toThrow('across tenants');
  });
});
