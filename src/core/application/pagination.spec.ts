import { pageOf } from './pagination';

describe('pageOf', () => {
  it('answers the items with the page, its size, the total and the number of pages, rounded up', () => {
    expect(pageOf(['c'], 3, 2, 2)).toEqual({
      items: ['c'],
      pagination: { page: 2, pageSize: 2, totalItems: 3, totalPages: 2 },
    });
  });

  it('counts no page for an empty list, and keeps the page asked for', () => {
    expect(pageOf([], 0, 1, 20)).toEqual({
      items: [],
      pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 },
    });
  });

  it('keeps the wire key order of every paged route', () => {
    const page = pageOf([1], 1, 1, 1);

    expect(Object.keys(page)).toEqual(['items', 'pagination']);
    expect(Object.keys(page.pagination)).toEqual(['page', 'pageSize', 'totalItems', 'totalPages']);
  });
});
