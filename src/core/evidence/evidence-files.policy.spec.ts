import { assertEvidenceFileList, requireEvidenceFiles } from './evidence-files.policy';

const spec = { field: 'evidenceDocumentIds', purpose: 'DEVICE_EVIDENCE', maxFiles: 3 };

describe('requireEvidenceFiles', () => {
  it.each([undefined, []])('requires evidence when the supplied list is %j', (ids) => {
    expect.assertions(1);
    try {
      requireEvidenceFiles(ids, spec);
    } catch (error) {
      expect(error).toMatchObject({
        code: 'EVIDENCE_FILE_REQUIRED',
        ...spec,
        message: 'At least one evidence file is required (at most 3).',
      });
    }
  });

  it('accepts one evidence file', () => {
    expect(() => requireEvidenceFiles(['a'], spec)).not.toThrow();
  });
});

describe('assertEvidenceFileList', () => {
  it('normalizes and sorts the file ids', () => {
    expect(assertEvidenceFileList(['B', 'a'], 3)).toEqual(['a', 'b']);
  });

  it.each([
    { ids: ['a', 'b', 'c', 'd'], problem: 'TOO_MANY' },
    { ids: ['a', 'A'], problem: 'DUPLICATE' },
  ])('rejects $problem', ({ ids, problem }) => {
    expect.assertions(1);
    try {
      assertEvidenceFileList(ids, 3);
    } catch (error) {
      expect(error).toMatchObject({ code: 'EVIDENCE_FILE_INVALID', problem });
    }
  });
});
