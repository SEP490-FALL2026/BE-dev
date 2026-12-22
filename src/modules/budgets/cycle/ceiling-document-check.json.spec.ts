import { ceilingDocumentCheckJson, type CeilingDocumentCheck } from './ceiling-document-check.json';

const meta = { attachmentId: '10000000-0000-4000-8000-000000000001', checkedAt: '2026-12-16T10:00:00.000Z' };

it('round trips both document check formats and reads a legacy null value', () => {
  const value: CeilingDocumentCheck = {
    xlsx: { ...meta, unreadable: false, year: 2027, ceilingMinor: '1200000000', reserveMinor: '0' },
    pdf: { ...meta, unreadable: true, providerMode: 'MODEL' },
  };
  expect(ceilingDocumentCheckJson.decode(ceilingDocumentCheckJson.encode(value))).toEqual(value);

  const readablePdf: CeilingDocumentCheck = {
    xlsx: null,
    pdf: {
      ...meta,
      unreadable: false,
      providerMode: 'SIMULATED',
      year: { value: 2027, status: 'VERIFIED' },
      ceilingAmountMinor: { value: '1200000000', status: 'VERIFIED' },
      signedOn: { value: '2027-01-15', status: 'VERIFIED' },
    },
  };
  expect(ceilingDocumentCheckJson.decode(ceilingDocumentCheckJson.encode(readablePdf))).toEqual(readablePdf);
  expect(ceilingDocumentCheckJson.decode(null)).toBeNull();

  // Legacy DB JSON missing providerMode decodes to providerMode: null
  const legacyDecoded = ceilingDocumentCheckJson.decode({
    xlsx: null,
    pdf: {
      ...meta,
      unreadable: false,
      year: { value: 2027, status: 'VERIFIED' },
      ceilingAmountMinor: { value: '1200000000', status: 'VERIFIED' },
      signedOn: { value: '2027-01-15', status: 'VERIFIED' },
    },
  });
  expect(legacyDecoded?.pdf?.providerMode).toBeNull();
});
