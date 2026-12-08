import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdminAgentDetailDto,
  AdminAgentFilter,
  AdminAgentRowDto,
  AdminStoreSubscriptionRowDto,
  GrantAgentDaysInput,
  Paged,
  RecordAgentPaymentInput,
  SetAgentStatusInput,
  SetAgentVerificationInput,
} from '@sc/shared';
import { apiFetch } from './client';
import { listQuery, type ListParams } from './paging';

const AGENTS_KEY = ['admin', 'agents'] as const;

export function useAgents(params: ListParams & { filter?: AdminAgentFilter | undefined } = {}) {
  return useQuery({
    queryKey: [...AGENTS_KEY, 'list', params],
    queryFn: () => apiFetch<Paged<AdminAgentRowDto>>(`/v1/admin/agents${listQuery(params)}`),
    placeholderData: keepPreviousData,
  });
}

export function useAgentDetail(agentId: string | null) {
  return useQuery({
    queryKey: [...AGENTS_KEY, 'detail', agentId],
    queryFn: () => apiFetch<AdminAgentDetailDto>(`/v1/admin/agents/${agentId ?? ''}`),
    enabled: agentId !== null,
  });
}

export function useStoreSubscriptions(params: ListParams & { status?: string | undefined } = {}) {
  return useQuery({
    queryKey: [...AGENTS_KEY, 'store', params],
    queryFn: () =>
      apiFetch<Paged<AdminStoreSubscriptionRowDto>>(
        `/v1/admin/store-subscriptions${listQuery(params)}`,
      ),
    placeholderData: keepPreviousData,
  });
}

function useAgentAction<Input>(agentId: string, path: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Input) =>
      apiFetch<AdminAgentDetailDto>(`/v1/admin/agents/${agentId}/${path}`, {
        method: 'POST',
        body: input,
      }),
    onSuccess: (detail) => {
      queryClient.setQueryData([...AGENTS_KEY, 'detail', agentId], detail);
      void queryClient.invalidateQueries({ queryKey: [...AGENTS_KEY, 'list'] });
      void queryClient.invalidateQueries({ queryKey: [...AGENTS_KEY, 'store'] });
    },
  });
}

export const useSetAgentStatus = (agentId: string) =>
  useAgentAction<SetAgentStatusInput>(agentId, 'status');
export const useSetAgentVerification = (agentId: string) =>
  useAgentAction<SetAgentVerificationInput>(agentId, 'verification');
export const useRecordAgentPayment = (agentId: string) =>
  useAgentAction<RecordAgentPaymentInput>(agentId, 'payments');
export const useGrantAgentDays = (agentId: string) =>
  useAgentAction<GrantAgentDaysInput>(agentId, 'grants');
