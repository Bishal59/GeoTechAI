import FetchClient from "../utils/FetchClient";

const apiClient = FetchClient.create();

export interface AdminUser {
  project_ids: any;
  id: number;
  email: string;
  role: string;
  is_active: boolean;
  is_admin: boolean;
  credits: number;
  company_id: number | null;
  full_name: string | null;
  company_name: string | null;
  created_at: Date | null;
}

export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface GetUsersResponse {
  data: AdminUser[];
  meta?: PaginationMeta;
}

export const adminApi = {
  getUsers: async (
    search?: string,
    page?: number,
  ): Promise<GetUsersResponse> => {
    const params = new URLSearchParams();
    if (search) params.append("search", search);
    if (page) params.append("page", page.toString());

    const queryStr = params.toString() ? `?${params.toString()}` : "";
    const url = `/admin/users${queryStr}`;
    const response = await apiClient.get(url);
    const bodyData = await response.json();

    let usersList: AdminUser[] = [];
    // Safety wrapper: support array format, wrapped { data: [...] } or { users: [...] } object
    if (Array.isArray(bodyData)) {
      usersList = bodyData;
    } else if (bodyData && Array.isArray(bodyData.data)) {
      usersList = bodyData.data;
    } else if (bodyData && Array.isArray(bodyData.users)) {
      usersList = bodyData.users;
    }

    return {
      data: usersList,
      meta: bodyData?.meta || undefined,
    };
  },
  addCredits: async (id: number | string, amount: number) => {
    const response = await apiClient.post(
      `/admin/users/${id}/credits/add`,
      JSON.stringify({ amount }),
      { "Content-Type": "application/json" },
    );
    const bodyData = await response.json();
    return bodyData;
  },
  deductCredits: async (id: number | string, amount: number) => {
    const response = await apiClient.post(
      `/admin/users/${id}/credits/deduct`,
      JSON.stringify({ amount }),
      { "Content-Type": "application/json" },
    );
    const bodyData = await response.json();
    return bodyData;
  },
  getUserProjects: async (userId: number | string) => {
    const params = new URLSearchParams({ user_id: String(userId) });
    const response = await apiClient.get(`/admin/projects?${params}`);
    const bodyData = await response.json();
    return bodyData;
  },
};
