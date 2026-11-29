import { apiConfig, apiPut } from './apiConfig';

// Self-service password change (requires the current password)
export const changePassword = (userId, currentPassword, newPassword) =>
  apiPut(`${apiConfig.endpoints.users}/${userId}/password`, { currentPassword, newPassword });
