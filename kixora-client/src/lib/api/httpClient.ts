import axios from "axios";
import { serverApi } from "../config";

/**
 * Shared singleton Axios HTTP client configured for Kixora Express BFF.
 * Automatically sends httpOnly cookies with credentials and sets base API URL.
 */
export const httpClient = axios.create({
  baseURL: serverApi,
  withCredentials: true,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

httpClient.interceptors.response.use(
  (response) => response,
  (error) => {
    return Promise.reject(error);
  }
);

export default httpClient;
