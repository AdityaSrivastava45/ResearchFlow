import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import type { LoginIn, Me, PasswordIn, ProfileIn, RegisterIn, User } from '@researchflow/shared';
import { apiClient } from '../../lib/api-client.js';

export const ME_QUERY_KEY = ['auth', 'me'] as const;

export function useMe() {
  return useQuery({
    queryKey: ME_QUERY_KEY,
    queryFn: () => apiClient.get<Me>('/api/v1/auth/me'),
    retry: false,
    staleTime: 60_000,
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: RegisterIn) => apiClient.post<User>('/api/v1/auth/register', input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
    },
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginIn) => apiClient.post<User>('/api/v1/auth/login', input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: () => apiClient.post<void>('/api/v1/auth/logout'),
    onSuccess: () => {
      queryClient.clear();
      void navigate('/login', { replace: true });
    },
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ProfileIn) => apiClient.patch<Me>('/api/v1/auth/me', input),
    onSuccess: (me) => {
      queryClient.setQueryData(ME_QUERY_KEY, me);
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (input: PasswordIn) => apiClient.post<void>('/api/v1/auth/password', input),
  });
}
