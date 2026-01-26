import axios from 'axios';

const api = axios.create({
  baseURL:  'http://localhost:9000',
});


api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error.response?.status;
    const message = error.response?.data?.message;

    // Only clear token when it’s truly invalid/expired
    // (adjust to your backend error format)
    if (status === 401 ) {
      localStorage.removeItem("accessToken");
       localStorage.removeItem("companyId");
      localStorage.removeItem("userId");
      window.location.href = "/login";
    }

    return Promise.reject(error);
  }
);


export default api;
