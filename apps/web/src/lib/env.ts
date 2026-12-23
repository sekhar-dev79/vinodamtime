import { VinodamApiClient } from '@vinodam/api-client';

export const API_URL =
  import.meta.env.VITE_API_URL || (typeof window !== 'undefined' ? '/api/v1' : 'http://localhost:4000/api/v1');

export const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:4000');

export const apiClient = new VinodamApiClient(API_URL);
