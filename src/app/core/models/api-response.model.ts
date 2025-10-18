/**
 * Backend API Response wrapper
 * Backend genelde response'u bir wrapper içinde döner
 */
export interface ApiResponse<T> {
  data?: T;
  value?: T;
  result?: T;
  success?: boolean;
  isSuccess?: boolean;
  message?: string;
}
