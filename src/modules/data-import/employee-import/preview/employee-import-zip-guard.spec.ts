import { deflateRawSync } from 'node:zlib';
import { readUploadedEmployeeFile } from './employee-import-xlsx.service';

// Archives are built in memory, byte by byte, so every field the guard reads can be made to lie.
interface EntrySpec {
  name: string;
  payload: Buffer;
  method?: number;
  declaredUncompressed?: number;
  declaredCompressed?: number;
  flags?: number;
  localSignature?: number;
}
interface ArchiveSpec {
  count?: number;
  entriesOnDisk?: number;
  disk?: number;
  centralSignature?: number;
  directoryOffsetDelta?: number;
  directorySizeDelta?: number;
  zip64Locator?: boolean;
}

function buildZip(entries: EntrySpec[], archive: ArchiveSpec = {}): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const entry of entries) {
    const method = entry.method ?? 8;
    const data = method === 8 ? deflateRawSync(entry.payload) : entry.payload;
    const name = Buffer.from(entry.name);
    const local = Buffer.alloc(30 + name.length);
    local.writeUInt32LE(entry.localSignature ?? 0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(entry.flags ?? 0, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(name.length, 26);
    name.copy(local, 30);
    const central = Buffer.alloc(46 + name.length);
    central.writeUInt32LE(archive.centralSignature ?? 0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(entry.flags ?? 0, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt32LE(entry.declaredCompressed ?? data.length, 20);
    central.writeUInt32LE(entry.declaredUncompressed ?? entry.payload.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    name.copy(central, 46);
    locals.push(local, data);
    centrals.push(central);
    offset += local.length + data.length;
  }
  const directory = Buffer.concat(centrals);
  const locator = archive.zip64Locator ? Buffer.alloc(20) : Buffer.alloc(0);
  if (archive.zip64Locator) locator.writeUInt32LE(0x07064b50, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(archive.disk ?? 0, 4);
  eocd.writeUInt16LE(archive.entriesOnDisk ?? archive.count ?? entries.length, 8);
  eocd.writeUInt16LE(archive.count ?? entries.length, 10);
  eocd.writeUInt32LE(directory.length + (archive.directorySizeDelta ?? 0), 12);
  eocd.writeUInt32LE(offset + (archive.directoryOffsetDelta ?? 0), 16);
  return Buffer.concat([...locals, directory, locator, eocd]);
}

const zeros = (megabytes: number) => Buffer.alloc(megabytes * 1024 * 1024);

describe('employee workbook size limit', () => {
  it('bypass 1 end to end: the default 20 MB limit holds for a lying 30 MB entry before the workbook library runs', async () => {
    const bytes = buildZip([{ name: 'xl/bomb.xml', payload: zeros(30), declaredUncompressed: 100 }]);
    await expect(readUploadedEmployeeFile({ fileName: 'bomb.xlsx', bytes })).rejects.toMatchObject({
      name: 'ImportFileUnreadableError',
      reason: 'UNCOMPRESSED_SIZE_EXCEEDED',
    });
  });
});
