import axios from "axios";

let authExpiredHandler = null;

const api = axios.create({
  timeout: 15000,
  timeoutErrorMessage: "The server took too long to respond. Please try again.",
});

const setAuthExpiredHandler = (handler) => {
  authExpiredHandler = handler;
  return () => {
    if (authExpiredHandler === handler) {
      authExpiredHandler = null;
    }
  };
};

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLoginRequest = error.config?.url === "/api/login";

    if (error.response?.status === 401 && !isLoginRequest) {
      window.localStorage.removeItem("loggedLeadAppUser");
      authExpiredHandler?.();
    }

    return Promise.reject(error);
  },
);

const getApiErrorMessage = (error, fallback) =>
  error.response?.data?.error ??
  (error.code === "ECONNABORTED"
    ? "The server took too long to respond. Please try again."
    : fallback);

export { api, getApiErrorMessage, setAuthExpiredHandler };
