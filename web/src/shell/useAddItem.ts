import { createContext, useContext } from 'react';

export const AddItemContext = createContext<(() => void) | null>(null);

/** Opens the app-wide "Add item" dialog. */
export function useAddItem(): () => void {
  const open = useContext(AddItemContext);
  if (!open) throw new Error('useAddItem must be used within AddItemProvider');
  return open;
}
