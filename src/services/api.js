import axios from "axios";
import { apiBaseUrl } from "../config/apiBaseUrl";

const api = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: {
    Accept: "application/json",
  },
});

export default api;
