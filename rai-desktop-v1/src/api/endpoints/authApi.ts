import FetchClient from "../utils/FetchClient";

const apiClient = FetchClient.create();

export const authApi = {
  login: async (data: { email: string; password: string }) => {
    const response = await apiClient.post("/auth/login", JSON.stringify(data), {
      "Content-Type": "application/json",
    });

    const bodyData = await response.json();
    return bodyData; // expected { token, user }
  },
  register: async (data: {
    email: string;
    password: string;
    company_name: string;
    full_name: string;
    phone_number: string;
    accepted_terms: boolean;
    geotech_report?: boolean;
    pdf_annotator?: boolean;
  }) => {
    const response = await apiClient.post(
      "/auth/register",
      JSON.stringify(data),
      {
        "Content-Type": "application/json",
      },
    );

    const bodyData = await response.json();
    return bodyData;
  },
  me: async () => {
    const response = await apiClient.get("/auth/me");
    const bodyData = await response.json();
    return bodyData; // expected user object
  },
  verify: async (link: string) => {
    const response = await apiClient.post(`/auth/verify?link=${link}`, undefined, {
      "Content-Type": "application/json",
    });
    const bodyData = await response.json();
    return bodyData;
  },
  forgotPassword: async (email: string) => {
    const response = await apiClient.post("/auth/forgot", JSON.stringify({ email }), {
      "Content-Type": "application/json",
    });
    const bodyData = await response.json();
    return bodyData;
  },
  resetPassword: async (password: string, link: string) => {
    const response = await apiClient.post(`/auth/reset?link=${link}`, JSON.stringify({ password }), {
      "Content-Type": "application/json",
    });
    const bodyData = await response.json();
    return bodyData;
  },
  changePassword: async (data: { current_password: string; new_password: string }) => {
    const response = await apiClient.post("/auth/change", JSON.stringify(data), {
      "Content-Type": "application/json",
    });
    const bodyData = await response.json();
    return bodyData;
  },
};

export const designReview = {
  postDesign: async (data: any) => {
    const response = await apiClient.post("/design", data);
    const bodyData = await response.json();
    return bodyData;
  },
};

export const fileAPI = {
  postFile: async (data: any) => {
    const response = await apiClient.post("/file", data);
    const bodyData = await response.json();
    return bodyData;
  },
  getFile: async (id: string) => {
    const response = await apiClient.get("/file/" + id);
    const bodyData = await response.json();
    return bodyData;
  },
};

export const projectAPI = {
  postProject: async (data: any) => {
    const response = await apiClient.post("/project", JSON.stringify(data), {
      "Content-Type": "application/json",
    });
    const bodyData = await response.json();
    return bodyData;
  },
  getSingleProject: async (id: string) => {
    const response = await apiClient.get("/project/" + id);
    const bodyData = await response.json();
    return bodyData;
  },
  getPaginatedProject: async () => {
    const response = await apiClient.get("/project");
    const bodyData = await response.json();
    return bodyData;
  },
  getPaginatedFilesByProject: async (id: string) => {
    const response = await apiClient.get("/project/list/" + id);
    const bodyData = await response.json();
    return bodyData;
  },
};
