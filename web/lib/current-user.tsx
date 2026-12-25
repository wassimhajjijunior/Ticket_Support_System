"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { fetchCurrentOrg, fetchCurrentUser, getApiErrorMessage } from "./api";
import type { OrgDto, UserDto } from "./types";

interface CurrentUserValue {
  user: UserDto | null;
  /** The caller's workspace; null while loading or if it could not be read. */
  org: OrgDto | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

const CurrentUserContext = createContext<CurrentUserValue>({
  user: null,
  org: null,
  loading: true,
  error: null,
  refresh: () => {},
});

export function UserProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [org, setOrg] = useState<OrgDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = requestId.current + 1;
    requestId.current = id;

    setLoading(true);
    setError(null);

    const orgTask = fetchCurrentOrg().catch(() => null);
    try {
      const result = await fetchCurrentUser();
      if (requestId.current === id) setUser(result);
      const workspace = await orgTask;
      if (requestId.current === id) setOrg(workspace);
    } catch (reason: unknown) {
      if (requestId.current === id) {
        setUser(null);
        setError(getApiErrorMessage(reason, "We couldn't load your profile."));
      }
    } finally {
      if (requestId.current === id) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => {
      requestId.current += 1;
    };
  }, [load]);

  const value = useMemo(
    () => ({ user, org, loading, error, refresh: () => void load() }),
    [user, org, loading, error, load]
  );

  return (
    <CurrentUserContext.Provider value={value}>
      {children}
    </CurrentUserContext.Provider>
  );
}

export function useCurrentUser(): CurrentUserValue {
  return useContext(CurrentUserContext);
}
