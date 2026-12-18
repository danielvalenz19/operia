import { configureStore } from "@reduxjs/toolkit";
import { createApi } from "@reduxjs/toolkit/query/react";
import { MobileError, operiaRequest } from "./auth";

export const api = createApi({
  reducerPath: "operiaMobile",
  keepUnusedDataFor: 15,
  baseQuery: async (path: string, { signal }) => {
    try { return { data: await operiaRequest(path, { signal }) }; }
    catch (error) {
      return { error: { status: error instanceof MobileError ? error.status : 0,
        message: error instanceof MobileError ? error.message : "Sin conexión con Cuadrevo." } };
    }
  },
  endpoints: (build) => ({ data: build.query<unknown, string>({ query: (path) => path }) }),
});

export const store = configureStore({ reducer: { [api.reducerPath]: api.reducer },
  middleware: (getDefault) => getDefault().concat(api.middleware) });

export function useData<T>(path?: string) {
  const response = api.useDataQuery(path ?? "", { skip: !path, refetchOnMountOrArgChange: true });
  return { data: response.currentData as T | undefined, busy: response.isFetching,
    error: response.error && "message" in response.error ? String(response.error.message) : "",
    refresh: () => { if (path) void response.refetch(); } };
}
