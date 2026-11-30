import type {
  AccountPlanResponse,
  AccountPlansControllerListQuery,
  CreateAccountPlanRequest,
  ListAccountPlansResponseDto,
  UpdateAccountPlanRequest,
} from '@workspace/contracts';

import { http } from '@/lib/api/client';

const ACCOUNT_PLANS_PATH = '/v1/ledger/account-plans';

export const accountPlansApi = {
  list(query: AccountPlansControllerListQuery = {}): Promise<ListAccountPlansResponseDto> {
    return http.get<ListAccountPlansResponseDto>(ACCOUNT_PLANS_PATH, { query });
  },

  getById(id: string): Promise<AccountPlanResponse> {
    return http.get<AccountPlanResponse>(`${ACCOUNT_PLANS_PATH}/${id}`);
  },

  create(body: CreateAccountPlanRequest): Promise<AccountPlanResponse> {
    return http.post<AccountPlanResponse>(ACCOUNT_PLANS_PATH, body);
  },

  update(id: string, body: UpdateAccountPlanRequest): Promise<AccountPlanResponse> {
    return http.patch<AccountPlanResponse>(`${ACCOUNT_PLANS_PATH}/${id}`, body);
  },

  validate(id: string): Promise<AccountPlanResponse> {
    return http.post<AccountPlanResponse>(`${ACCOUNT_PLANS_PATH}/${id}/validate`);
  },

  deleteDraft(id: string): Promise<void> {
    return http.delete<void>(`${ACCOUNT_PLANS_PATH}/${id}`);
  },
};
