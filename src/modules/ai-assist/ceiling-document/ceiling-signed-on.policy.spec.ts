import { verifyCeilingSpans } from './ceiling-span.policy';

// Luật nhận ngày ký theo chữ đứng trước ngày trên cùng dòng: dấu ký, dẫn chiếu, ranh giới từ.
describe('ceiling signedOn context', () => {
  it.each([
    ['a reference word', 'Căn cứ văn bản 1/1/2027', '1/1/2027', 'NEEDS_CHECK'],
    ['a reference word glued to the date', 'theo1/1/2027', '1/1/2027', 'NEEDS_CHECK'],
    ['a longer word that starts like a reference word', 'theox 1/1/2027', '1/1/2027', 'VERIFIED'],
    ['a reference word after the date', '1/1/2027 theo quy định', '1/1/2027', 'VERIFIED'],
    ['a reference word before the second date only', 'Hạn 1/1/2027, theo 1/1/2027', '1/1/2027', 'NEEDS_CHECK'],
    ['a number, then a day word', 'Số 12 ngày 1/1/2027', '1/1/2027', 'NEEDS_CHECK'],
    ['a number, then a written-out date', 'Số 12 ngày 1 tháng 1 năm 2027', 'ngày 1 tháng 1 năm 2027', 'NEEDS_CHECK'],
    ['a day word before the number', 'Ngày họp, văn bản số 5: 1/1/2027', '1/1/2027', 'VERIFIED'],
    ['a longer word that starts like "số"', 'Song hành ngày 1/1/2027', '1/1/2027', 'VERIFIED'],
    ['a signing label before one of two dates', 'Hạn 31/12/2026, ngày ký 1/1/2027', '1/1/2027', 'VERIFIED'],
    ['a signing label before the other date', 'Hạn 31/12/2026, ngày ký 1/1/2027', '31/12/2026', 'NEEDS_CHECK'],
    ['a place and day heading', 'Hạn 31/12/2026\nHà Nội, ngày 1/1/2027', '1/1/2027', 'VERIFIED'],
    ['two dates and no signing mark', 'Hạn 31/12/2026, họp 1/1/2027', '1/1/2027', 'NEEDS_CHECK'],
  ])('judges signedOn by what stands before the date: %s', (_label, sourceText, text, status) => {
    // `year` có mặt để ngày ký không bị ép về NOT_FOUND khi AI không đọc ra trường nào khác.
    const result = verifyCeilingSpans({ year: { text: '2027' }, ceilingAmount: null, signedOn: { text } }, sourceText);
    expect(result.signedOn.status).toBe(status);
  });
});
