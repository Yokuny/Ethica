import { connect, disconnect, PendingUpload, Tenant } from '@fielddesk/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createMemoryFileStorage } from '../../providers/memory-file-storage.js';
import * as officeService from './office.service.js';

const PDF = Buffer.from('%PDF-1.7 conteúdo');
const bucket = createMemoryFileStorage();
let tenantId: string;
let counter = 0;

const usedBytes = async () => (await Tenant.findById(tenantId).lean())?.storageBytes ?? 0;
const keyOf = (name: string) => `tenants/${tenantId}/cases/c1/attachments/${name}`;

describe('office.service — envio direto ao bucket (AD-334)', () => {
  beforeAll(async () => {
    await connect(process.env.MONGODB_URI as string);
  });
  afterAll(async () => {
    await disconnect();
  });
  beforeEach(async () => {
    counter++;
    bucket.objects.clear();
    tenantId = (
      await Tenant.create({ name: `Escritório ${counter}`, document: `7777777700${String(counter).padStart(4, '0')}` })
    )._id.toString();
  });

  it('reserva a cota ao pedir o link e a cota passa a ser do arquivo ao confirmar', async () => {
    const link = await officeService.startUpload(bucket.storage, tenantId, {
      key: keyOf('a'),
      mime: 'application/pdf',
      bytes: PDF.length,
    });
    expect(link.headers).toEqual({ 'Content-Type': 'application/pdf' });
    expect(await usedBytes()).toBe(PDF.length);

    await expect(officeService.finishUpload(bucket.storage, tenantId, keyOf('a'))).rejects.toMatchObject({
      message: 'upload_not_received',
    });
    bucket.upload(link.url, PDF, 'application/pdf');
    expect(await officeService.finishUpload(bucket.storage, tenantId, keyOf('a'))).toEqual({
      bytes: PDF.length,
      mime: 'application/pdf',
    });
    expect(await usedBytes()).toBe(PDF.length);
    expect(await PendingUpload.countDocuments({ Tenant: tenantId })).toBe(0);
    await expect(officeService.finishUpload(bucket.storage, tenantId, keyOf('a'))).rejects.toMatchObject({
      message: 'not_found',
    });
  });

  it('pedir o link de novo não reserva duas vezes', async () => {
    const upload = { key: keyOf('a'), mime: 'application/pdf', bytes: PDF.length };
    await officeService.startUpload(bucket.storage, tenantId, upload);
    await officeService.startUpload(bucket.storage, tenantId, upload);
    expect(await usedBytes()).toBe(PDF.length);
    await officeService.startUpload(bucket.storage, tenantId, { ...upload, bytes: 99 });
    expect(await usedBytes()).toBe(99);
    expect(await PendingUpload.countDocuments({ Tenant: tenantId })).toBe(1);
  });

  it('arquivo que não confere sai do bucket e devolve a cota', async () => {
    const html = Buffer.from('<html>abcdefghijk');
    const link = await officeService.startUpload(bucket.storage, tenantId, {
      key: keyOf('a'),
      mime: 'application/pdf',
      bytes: html.length,
    });
    bucket.upload(link.url, html, 'application/pdf');
    await expect(officeService.finishUpload(bucket.storage, tenantId, keyOf('a'))).rejects.toMatchObject({
      message: 'upload_mismatch',
    });
    expect(bucket.objects.size).toBe(0);
    expect(await usedBytes()).toBe(0);
  });

  it('o próximo pedido de link acerta os envios vencidos do escritório', async () => {
    const past = new Date(Date.now() - 60 * 60 * 1000);
    const link = await officeService.startUpload(
      bucket.storage,
      tenantId,
      { key: keyOf('a'), mime: 'application/pdf', bytes: PDF.length },
      past,
    );
    bucket.upload(link.url, PDF, 'application/pdf');
    await officeService.startUpload(bucket.storage, tenantId, { key: keyOf('b'), mime: 'image/png', bytes: 10 });
    expect(bucket.objects.has(keyOf('a'))).toBe(false);
    expect(await usedBytes()).toBe(10);
    expect(await PendingUpload.find({ Tenant: tenantId }).distinct('key')).toEqual([keyOf('b')]);
  });

  it('sem cota, nada fica pendente', async () => {
    await Tenant.updateOne({ _id: tenantId }, { storageBytes: 1024 * 1024 * 1024 - 5 });
    await expect(
      officeService.startUpload(bucket.storage, tenantId, { key: keyOf('a'), mime: 'application/pdf', bytes: 10 }),
    ).rejects.toMatchObject({ message: 'storage_quota_exceeded' });
    expect(await PendingUpload.countDocuments({ Tenant: tenantId })).toBe(0);
  });
});
