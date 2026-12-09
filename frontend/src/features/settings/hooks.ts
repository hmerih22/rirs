import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ApiError } from "@/lib/api";
import { settingsKeys } from "./keys";
import type { SettingValues, UpdateSettingsResult } from "./types";

export function useSettings() {
  return useQuery<SettingValues, ApiError>({
    queryKey: settingsKeys.all,
    queryFn: () => api<SettingValues>("/settings"),
  });
}

export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation<UpdateSettingsResult, ApiError, SettingValues>({
    mutationFn: (values) =>
      api<UpdateSettingsResult>("/settings", {
        method: "PUT",
        body: JSON.stringify(values),
      }),
    onSuccess: (result) =>
      queryClient.setQueryData(settingsKeys.all, result.values),
  });
}
