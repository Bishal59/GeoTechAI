import FetchClient from "../utils/FetchClient";

const apiClient = FetchClient.create();

export type BlogTag =
  | string
  | {
      id?: number;
      title: string;
    };

export interface BlogPost {
  id?: number;
  title: string;
  description: string;
  tags: BlogTag[];
  images: string[];
  slug?: string;
  created_at?: string;
}

export interface CreateBlogPayload {
  title: string;
  description: string;
  tags: string[];
  images: string[];
}

export interface UpdateBlogPayload {
  title: string;
  description: string;
  tags: string[];
  images: string[];
}

export const blogApi = {
  listBlogs: async (): Promise<BlogPost[]> => {
    const response = await apiClient.get("/blog");
    const bodyData = await response.json();
    if (Array.isArray(bodyData)) {
      return bodyData;
    }
    if (bodyData?.data && Array.isArray(bodyData.data)) {
      return bodyData.data;
    }
    if (bodyData?.blogs && Array.isArray(bodyData.blogs)) {
      return bodyData.blogs;
    }
    return [];
  },

  getBlogBySlug: async (slug: string): Promise<BlogPost> => {
    const response = await apiClient.get(`/blog/${encodeURIComponent(slug)}`);
    const bodyData = await response.json();
    if (bodyData?.blog) return bodyData.blog;
    if (bodyData?.data) return bodyData.data;
    return bodyData;
  },

  getBlogById: async (id: number | string): Promise<BlogPost> => {
    const response = await apiClient.get(`/blog/${id}`);
    const bodyData = await response.json();
    if (bodyData?.blog) return bodyData.blog;
    if (bodyData?.data) return bodyData.data;
    return bodyData;
  },

  createBlog: async (payload: CreateBlogPayload): Promise<BlogPost> => {
    const response = await apiClient.post("/blog", JSON.stringify(payload), {
      "Content-Type": "application/json",
    });
    return await response.json();
  },

  updateBlog: async (
    id: number | string,
    payload: UpdateBlogPayload,
  ): Promise<BlogPost> => {
    const response = await apiClient.patch(
      `/blog/${id}`,
      JSON.stringify(payload),
      { "Content-Type": "application/json" },
    );
    return await response.json();
  },

  deleteBlog: async (id: number | string): Promise<void> => {
    await apiClient.delete(`/blog/${id}`);
  },
};
