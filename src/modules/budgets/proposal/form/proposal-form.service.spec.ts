import type { ObjectStoragePort } from '../../../../infrastructure/object-storage/object-storage.port';
import { ObjectStorageUnavailableError } from '../../../../infrastructure/object-storage/object-storage.errors';
import { ProposalFormService } from './proposal-form.service';

const form = { id: 'form', finalObjectKey: 'test/bm10', sizeBytes: 100 };

function setup() {
  const readPrefix = jest.fn<
    ReturnType<ObjectStoragePort['readPrefix']>,
    Parameters<ObjectStoragePort['readPrefix']>
  >();
  const service = new ProposalFormService(
    undefined as never,
    undefined as never,
    undefined as never,
    undefined as never,
    undefined as never,
    {
      readPrefix,
      putObject: jest.fn(),
      createUploadUrl: jest.fn(),
      createDownloadUrl: jest.fn(),
      head: jest.fn(),
      copyIfMatch: jest.fn(),
      delete: jest.fn(),
    },
  );
  return { service, readPrefix };
}

describe('reading an uploaded BM-10', () => {
  it('VD-35b returns FILE_UNREADABLE without reading an oversized object', async () => {
    const { service, readPrefix } = setup();
    const checked = await service.read({ ...form, sizeBytes: 2_000_000 });
    expect(checked.problems.map(({ kind }) => kind)).toEqual(['FILE_UNREADABLE']);
    expect(readPrefix).not.toHaveBeenCalled();
  });

  it('treats a missing object as unreadable and preserves real storage failures', async () => {
    const { service, readPrefix } = setup();
    readPrefix.mockRejectedValueOnce(Object.assign(new Error('Missing'), { name: 'NotFound' }));
    expect((await service.read(form)).problems.map(({ kind }) => kind)).toEqual(['FILE_UNREADABLE']);
    expect(readPrefix).toHaveBeenCalledWith(form.finalObjectKey, form.sizeBytes);
    readPrefix.mockRejectedValueOnce(new ObjectStorageUnavailableError());
    await expect(service.read(form)).rejects.toBeInstanceOf(ObjectStorageUnavailableError);
  });
});
