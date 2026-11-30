'use client';

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryOptions,
  type UseQueryResult,
} from '@tanstack/react-query';
import type {
  AccountPlanResponse,
  AccountPlansControllerListQuery,
  CreateAccountPlanRequest,
  ListAccountPlansResponseDto,
  UpdateAccountPlanRequest,
} from '@workspace/contracts';

import { accountPlansApi } from '../account-plans/api';
import { accountingKeys } from '@/lib/state/query-keys';

type AccountPlanListOptions = Omit<
  UseQueryOptions<ListAccountPlansResponseDto, Error>,
  'queryKey' | 'queryFn'
>;

type AccountPlanDetailOptions = Omit<
  UseQueryOptions<AccountPlanResponse, Error>,
  'queryKey' | 'queryFn'
>;

export function useAccountPlans(
  query: AccountPlansControllerListQuery = {},
  options: AccountPlanListOptions = {},
): UseQueryResult<ListAccountPlansResponseDto, Error> {
  return useQuery({
    ...options,
    queryKey: accountingKeys.accountPlans.list({ ...query }),
    queryFn: () => accountPlansApi.list(query),
  });
}

export function useAccountPlan(
  id: string,
  options: AccountPlanDetailOptions = {},
): UseQueryResult<AccountPlanResponse, Error> {
  return useQuery({
    ...options,
    enabled: Boolean(id) && options.enabled !== false,
    queryKey: accountingKeys.accountPlans.detail(id),
    queryFn: () => accountPlansApi.getById(id),
  });
}

export function useCreateAccountPlan(): UseMutationResult<
  AccountPlanResponse,
  Error,
  CreateAccountPlanRequest
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: accountPlansApi.create,
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: accountingKeys.accountPlans.all(),
      }),
  });
}

export function useUpdateAccountPlan(): UseMutationResult<
  AccountPlanResponse,
  Error,
  { id: string; body: UpdateAccountPlanRequest }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => accountPlansApi.update(id, body),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: accountingKeys.accountPlans.all(),
      }),
  });
}

export function useValidateAccountPlan(): UseMutationResult<AccountPlanResponse, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: accountPlansApi.validate,
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: accountingKeys.accountPlans.all(),
      }),
  });
}

export function useDeleteAccountPlan(): UseMutationResult<void, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: accountPlansApi.deleteDraft,
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: accountingKeys.accountPlans.all(),
      }),
  });
}
