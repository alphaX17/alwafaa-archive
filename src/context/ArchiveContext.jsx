import { createContext, useCallback, useContext, useState } from 'react';
import { postAction } from '../api/client';

const ArchiveContext = createContext(null);

export function ArchiveProvider({ children }) {
  const [members, setMembers] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [ideas, setIdeas] = useState([]);
  const [calendar, setCalendar] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const loadArchiveData = useCallback(async (token, onUnauthorized) => {
    if (!token) return;
    setLoading(true);
    try {
      const data = await postAction({ action: 'get_archive_data', adminToken: token });
      if (data?.status === 'unauthorized') {
        onUnauthorized?.();
        return;
      }
      if (data?.status === 'success') {
        setMembers(Array.isArray(data.members) ? data.members : []);
        setInventory(Array.isArray(data.inventory) ? data.inventory : []);
        setIdeas(Array.isArray(data.ideas) ? data.ideas : []);
        setCalendar(Array.isArray(data.calendar) ? data.calendar : []);
        setLoaded(true);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const clearArchiveData = useCallback(() => {
    setMembers([]);
    setInventory([]);
    setIdeas([]);
    setCalendar([]);
    setLoaded(false);
  }, []);

  return (
    <ArchiveContext.Provider
      value={{
        members,
        inventory,
        ideas,
        calendar,
        loading,
        loaded,
        loadArchiveData,
        clearArchiveData,
      }}
    >
      {children}
    </ArchiveContext.Provider>
  );
}

export function useArchive() {
  const ctx = useContext(ArchiveContext);
  if (!ctx) throw new Error('useArchive must be used inside ArchiveProvider');
  return ctx;
}
