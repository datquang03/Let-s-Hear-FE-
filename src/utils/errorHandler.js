import { notifyError } from "../components/musicToastService";

const readValidationErrors = (errors) => {
  if (Array.isArray(errors)) {
    return errors
      .map((item) =>
        typeof item === "string" ? item : item?.message || item?.msg,
      )
      .filter(Boolean)
      .join(" · ");
  }

  if (errors && typeof errors === "object") {
    return Object.values(errors)
      .map((item) =>
        typeof item === "string" ? item : item?.message || item?.msg,
      )
      .filter(Boolean)
      .join(" · ");
  }

  return typeof errors === "string" ? errors : "";
};

export const getErrorMessage = (error, fallback = "Đã xảy ra lỗi") => {
  const responseData = error?.response?.data;
  const message =
    responseData?.message ||
    responseData?.error ||
    responseData?.data?.message ||
    readValidationErrors(responseData?.errors);

  if (typeof message === "string" && message.trim()) {
    return message.trim();
  }

  if (error?.isAxiosError && !error.response) {
    return "Không thể kết nối máy chủ. Vui lòng kiểm tra kết nối và thử lại.";
  }

  if (!error?.isAxiosError && typeof error?.message === "string") {
    return error.message;
  }

  return fallback;
};

export const handleApiError = (error, fallback) => {
  const message = getErrorMessage(error, fallback);
  notifyError(message);
  return message;
};
