import { BASE_URL } from '../config.js';

const ACCESS = 'sr:accessToken';
const REFRESH = 'sr:refreshToken';

const store = {
    get(key) {
        try {
            return localStorage.getItem(key);
        }
        catch {
            return null;
        }
    },
    set(key, value) {
        try {
            value ? localStorage.setItem(key, value) : localStorage.removeItem(key);
        }
        catch { }
    },
};

export const session = {
    get accessToken() {
        return store.get(ACCESS);
    },
    get refreshToken() {
        return store.get(REFRESH);
    },
    isLoggedIn() {
        return Boolean(this.accessToken || this.refreshToken);
    },
    save({ accessToken, refreshToken } = {}) {
        store.set(ACCESS, accessToken);
        store.set(REFRESH, refreshToken);
    },
    clear() {
        this.save();
    },
};

export class ApiError extends Error {
    constructor(message, status, code) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.code = code;
    }
}

export async function request(method, path, { body, rawBody, query, token } = {}) {
    const headers = { Accept: 'application/json' };
    const form = body instanceof FormData;
    if (body !== undefined && !form) {
        headers['Content-Type'] = 'application/json';
    }
    if (rawBody !== undefined) {
        headers['Content-Type'] = 'text/plain;charset=UTF-8';
    }
    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }
    
    const url = `${BASE_URL}${path}${query ? `?${new URLSearchParams(query)}` : ''}`;

    let res;
    try {
        res = await fetch(url, {
            method,
            headers,
            body: rawBody ?? (body === undefined || form ? body : JSON.stringify(body)),
        });
    } 
    catch {
        throw new ApiError('Không kết nối được máy chủ, vui lòng thử lại', 0);
    }

    const payload = await res.json().catch(() => null);
    if (!res.ok) {
        throw new ApiError(payload?.message || 'Có lỗi xảy ra, vui lòng thử lại', res.status, payload?.code);
    }
    return payload?.data;
}

let refreshing = null;

export function refresh() {
    const refreshToken = session.refreshToken;
    if (!refreshToken) {
        return Promise.reject(new ApiError('Bạn chưa đăng nhập', '401'));
    }
    refreshing ??= request('POST', '/auth/refresh-token', {
        query: {refreshToken}
    }).then(accessToken => {
        if (!accessToken) {
            throw new ApiError('Phiên đăng nhập đã hết hạn', 401);
        }
        store.set(ACCESS, accessToken);
        return accessToken;
    }).finally(() => {
        refreshing = null;
    });
    return refreshing;
}

export async function authorized(method, path, options = {}) {
    try {
        return await request(method, path, {
            ...options, token: session.accessToken
        });
    }
    catch (error) {
        if (error.status !== 401 && error.status !== 403 ) {
            throw error;
        }
        try {
            const token = await refresh();
            return await request(method, path, {
                ...options, token
            });
        }
        catch (retryError) {
            if (retryError.status == 401) {
                session.clear();
            }
            throw retryError;
        }
    }
}