import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ApiError } from "@/lib/api";
import { meKeys } from "./keys";
import type {
  ExtensionResult,
  MyLoan,
  MyReservationItem,
  MySummary,
} from "./types";

export function useMyLoans() {
  return useQuery<MyLoan[], ApiError>({
    queryKey: meKeys.loans(),
    queryFn: () => api<MyLoan[]>("/me/loans"),
  });
}

export function useMyReservations() {
  return useQuery<MyReservationItem[], ApiError>({
    queryKey: meKeys.reservations(),
    queryFn: () => api<MyReservationItem[]>("/me/reservations"),
  });
}

// US-08: osvežimo tudi ob napaki, ker je zavrnitev lahko posledica
// zastarelih podatkov (npr. medtem nastale rezervacije)
export function useExtendLoan() {
  const queryClient = useQueryClient();
  return useMutation<ExtensionResult, ApiError, string>({
    mutationFn: (loanId) =>
      api<ExtensionResult>(`/me/loans/${loanId}/extend`, { method: "POST" }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: meKeys.all }),
  });
}

export function useMySummary() {
  return useQuery<MySummary, ApiError>({
    queryKey: meKeys.summary(),
    queryFn: () => api<MySummary>("/me/summary"),
  });
}
