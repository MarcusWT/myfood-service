import { act, renderHook } from '@testing-library/react';
import { useViewPreferences, VIEW_KEY } from './useViewPreferences';

afterEach(() => vi.restoreAllMocks());

describe('useViewPreferences', () => {
  it('defaults to an ungrouped list and remembers changes', () => {
    const first = renderHook(useViewPreferences);
    expect(first.result.current).toMatchObject({ view: 'list', group: 'none' });
    act(() => first.result.current.setView('grid'));
    act(() => first.result.current.setGroup('expiry'));
    expect(renderHook(useViewPreferences).result.current).toMatchObject({
      view: 'grid',
      group: 'expiry',
    });
  });

  it.each(['{', 'null', '{"view":"table","group":"name"}'])('ignores stored %s', (stored) => {
    localStorage.setItem(VIEW_KEY, stored);
    expect(renderHook(useViewPreferences).result.current).toMatchObject({
      view: 'list',
      group: 'none',
    });
  });

  it('still works when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    const { result } = renderHook(useViewPreferences);
    act(() => result.current.setView('grid'));
    expect(result.current.view).toBe('grid');
  });
});
