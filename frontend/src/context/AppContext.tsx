import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { api } from "../api";
import type { DatasetSummary, Health, SystemInfo } from "../types";

interface AppContextValue {
  datasets: DatasetSummary[];
  selectedId: string | null;
  selected: DatasetSummary | null;
  selectDataset: (id: string | null) => void;
  refreshDatasets: () => Promise<DatasetSummary[]>;
  loadSample: () => Promise<DatasetSummary>;
  loadingDatasets: boolean;
  health: Health | null;
  system: SystemInfo | null;
  datasetError: string | null;
}

const AppContext = createContext<AppContextValue | null>(null);

const STORAGE_KEY = "tracelens.selectedDataset";

export function AppProvider({ children }: { children: ReactNode }) {
  const [datasets, setDatasets] = useState<DatasetSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(() => localStorage.getItem(STORAGE_KEY));
  const [loadingDatasets, setLoadingDatasets] = useState(true);
  const [health, setHealth] = useState<Health | null>(null);
  const [system, setSystem] = useState<SystemInfo | null>(null);
  const [datasetError, setDatasetError] = useState<string | null>(null);
  const firstLoad = useRef(true);

  const selectDataset = useCallback((id: string | null) => {
    setSelectedId(id);
    if (id) localStorage.setItem(STORAGE_KEY, id);
    else localStorage.removeItem(STORAGE_KEY);
  }, []);

  const refreshDatasets = useCallback(async () => {
    try {
      const response = await api<{ items: DatasetSummary[] }>("/datasets");
      setDatasets(response.items);
      setDatasetError(null);
      setSelectedId((current) => {
        if (current && response.items.some((d) => d.id === current)) return current;
        const next = response.items[0]?.id ?? null;
        if (next) localStorage.setItem(STORAGE_KEY, next);
        else localStorage.removeItem(STORAGE_KEY);
        return next;
      });
      return response.items;
    } catch (error) {
      setDatasetError(error instanceof Error ? error.message : "Could not load datasets.");
      return [];
    } finally {
      setLoadingDatasets(false);
      firstLoad.current = false;
    }
  }, []);

  useEffect(() => {
    void refreshDatasets();
    api<Health>("/health").then(setHealth).catch(() => setHealth(null));
    api<SystemInfo>("/system").then(setSystem).catch(() => setSystem(null));
  }, [refreshDatasets]);

  const loadSample = useCallback(async () => {
    const created = await api<DatasetSummary>("/datasets/sample", { method: "POST" });
    setDatasets((current) => [created, ...current.filter((item) => item.id !== created.id)]);
    setSelectedId(created.id);
    localStorage.setItem(STORAGE_KEY, created.id);
    setDatasetError(null);
    return created;
  }, []);

  const selected = useMemo(
    () => datasets.find((dataset) => dataset.id === selectedId) ?? null,
    [datasets, selectedId],
  );

  const value = useMemo(
    () => ({
      datasets,
      selectedId,
      selected,
      selectDataset,
      refreshDatasets,
      loadSample,
      loadingDatasets,
      health,
      system,
      datasetError,
    }),
    [datasets, selectedId, selected, selectDataset, refreshDatasets, loadSample, loadingDatasets, health, system, datasetError],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used inside AppProvider");
  return context;
}
