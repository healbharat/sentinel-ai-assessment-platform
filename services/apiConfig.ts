/**
 * Centralized Backend API Base URL resolver.
 * - Defaults to '' (same-origin `/api/...` via Vite proxy or reverse proxy)
 * - Set VITE_API_BASE_URL (e.g. https://sentinel-api.onrender.com) when hosting
 *   the frontend on Firebase Hosting separately from the Node/Express backend.
 */
export const API_BASE_URL = (
    ((import.meta as any).env?.VITE_API_BASE_URL as string | undefined) || ''
).replace(/\/+$/, '');

export function apiUrl(path: string): string {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${API_BASE_URL}${cleanPath}`;
}
