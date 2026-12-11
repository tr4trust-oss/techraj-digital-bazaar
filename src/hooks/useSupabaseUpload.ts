"use client";

import { useState, useRef, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

// Standard single-request upload endpoint. Correct for files under 6 MB —
// product images are capped at 5 MB client-side, so they always fit in one
// request. (Supabase reserves the resumable/TUS endpoint for large files.)
const uploadUrl = (bucket: string, path: string) =>
    `${SUPABASE_URL}/storage/v1/object/${bucket}/${encodeURI(path)}`;

// Hard ceiling for a single image upload. XMLHttpRequest.timeout guarantees the
// request can never hang forever on a dead TCP connection — the exact failure
// mode the previous tus-js-client implementation suffered from (it never set
// xhr.timeout, which is what caused isUploading to freeze on true). 90 s is very
// generous for an image ≤5 MB, even on a slow mobile connection.
const UPLOAD_TIMEOUT_MS = 90_000;

// Hard ceiling on the pre-flight getSession() await. Reading the cached JWT is
// normally instant; anything longer means supabase-js is stuck acquiring its
// session lock, so we bail out rather than let the whole upload hang forever.
const SESSION_TIMEOUT_MS = 8_000;

interface UseSupabaseUploadOptions {
    bucket: string;
    endpoint?: string;
    onSuccess?: (publicUrl: string) => void;
    onError?: (error: Error) => void;
}

interface UploadState {
    progress: number;
    isUploading: boolean;
    error: string | null;
}

const TOKEN_EXPIRY_BUFFER_MS = 60_000;

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
    return Promise.race([
        promise,
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error(label)), ms)),
    ]);
}

function isSessionExpiredOrExpiring(session: { expires_at?: number } | null): boolean {
    if (!session?.expires_at || typeof session.expires_at !== "number") return false;
    return session.expires_at * 1000 <= Date.now() + TOKEN_EXPIRY_BUFFER_MS;
}

export function useSupabaseUpload({ bucket, endpoint, onSuccess, onError }: UseSupabaseUploadOptions) {
    const [state, setState] = useState<UploadState>({
        progress: 0,
        isUploading: false,
        error: null,
    });

    // The in-flight request, so a superseding upload() or abort() can cancel it.
    const xhrRef = useRef<XMLHttpRequest | null>(null);

    // Generation counter — bumped at the start of every upload() call and inside
    // abort(). Every async callback captures its generation and no-ops if a newer
    // upload has superseded it by the time it fires, so a stale request can never
    // clobber state owned by a newer one.
    const genRef = useRef(0);

    // Callbacks stored in refs so async closures always call the latest version
    // without needing to be listed in useCallback deps.
    const onSuccessRef = useRef(onSuccess);
    const onErrorRef = useRef(onError);
    onSuccessRef.current = onSuccess;
    onErrorRef.current = onError;

    // Singleton Supabase client — only used to read/refresh the session token and
    // to build the public URL for direct storage uploads.
    const supabaseRef = useRef(createClient());

    const getValidAccessToken = useCallback(async (forceRefresh = false): Promise<{
        token: string | null;
        sessionError: string | null;
    }> => {
        const supabase = supabaseRef.current;

        if (!forceRefresh) {
            try {
                const sessionResult: {
                    data?: { session?: { access_token?: string; expires_at?: number } | null };
                    error?: { message?: string } | null;
                } = await withTimeout(
                    supabase.auth.getSession() as Promise<any>,
                    SESSION_TIMEOUT_MS,
                    "SESSION_TIMEOUT",
                );
                const session = sessionResult?.data?.session ?? null;
                if (session?.access_token && !isSessionExpiredOrExpiring(session)) {
                    return { token: session.access_token, sessionError: null };
                }
            } catch {
                // Fall through to refreshSession() if getSession() stalled or threw
            }
        }

        // Refresh when token is missing, expired/near expiry, or getSession() timed out
        try {
            const refreshResult: {
                data?: { session?: { access_token?: string; expires_at?: number } | null };
                error?: { message?: string } | null;
            } = await withTimeout(
                supabase.auth.refreshSession() as Promise<any>,
                SESSION_TIMEOUT_MS,
                "REFRESH_TIMEOUT",
            );
            const refreshedSession = refreshResult?.data?.session ?? null;
            if (refreshedSession?.access_token) {
                return { token: refreshedSession.access_token, sessionError: null };
            }
            if (refreshResult?.error) {
                return { token: null, sessionError: refreshResult.error.message || "Session refresh failed" };
            }
            return { token: null, sessionError: null };
        } catch (err: any) {
            return {
                token: null,
                sessionError: err?.message || "SESSION_TIMEOUT",
            };
        }
    }, []);

    const upload = useCallback(
        async (file: File, path: string) => {
            // Advance generation first, then cancel any in-flight upload. Doing it
            // in this order means the old request's abort/callbacks already see the
            // new generation and bail out instead of resetting the new upload.
            const gen = ++genRef.current;

            if (xhrRef.current) {
                xhrRef.current.abort();
                xhrRef.current = null;
            }

            setState({ progress: 0, isUploading: true, error: null });

            const { token: initialToken, sessionError } = await getValidAccessToken(false);
            if (gen !== genRef.current) return "";

            // When uploading to a dedicated server API endpoint (e.g. /api/admin/upload),
            // do NOT block on client navigator.locks timeouts if getSession() failed —
            // same-origin HTTP cookies are already sent and verified server-side via getUser().
            if (!endpoint) {
                if (!initialToken) {
                    const message = sessionError
                        ? "Could not verify your session. Please refresh the page and try again."
                        : "Not authenticated. Please log in again.";
                    setState({ progress: 0, isUploading: false, error: message });
                    onErrorRef.current?.(new Error(message));
                    return "";
                }

                if (!SUPABASE_URL || SUPABASE_URL.includes("mock.supabase.local")) {
                    return new Promise<string>((resolve) => {
                        const reader = new FileReader();
                        reader.onload = () => {
                            if (gen !== genRef.current) {
                                resolve("");
                                return;
                            }
                            const dataUrl = String(reader.result || "");
                            setState({ progress: 100, isUploading: false, error: null });
                            onSuccessRef.current?.(dataUrl);
                            resolve(dataUrl);
                        };
                        reader.onerror = () => {
                            if (gen !== genRef.current) {
                                resolve("");
                                return;
                            }
                            const msg = "Failed to read file for upload.";
                            setState({ progress: 0, isUploading: false, error: msg });
                            onErrorRef.current?.(new Error(msg));
                            resolve("");
                        };
                        reader.readAsDataURL(file);
                    });
                }
            }

            const sendUploadRequest = (
                token: string | null,
                allowRefreshRetry: boolean,
            ): Promise<string> => {
                return new Promise<string>((resolve) => {
                    const xhr = new XMLHttpRequest();
                    xhrRef.current = xhr;

                    if (endpoint) {
                        xhr.open("POST", endpoint);
                        xhr.withCredentials = true;
                        if (token) {
                            xhr.setRequestHeader("authorization", `Bearer ${token}`);
                        }
                    } else {
                        xhr.open("POST", uploadUrl(bucket, path));
                        // Both headers mirror what supabase-js sends, so the storage gateway
                        // authorises the request exactly as the SDK would.
                        xhr.setRequestHeader("authorization", `Bearer ${token}`);
                        xhr.setRequestHeader("apikey", ANON_KEY);
                        xhr.setRequestHeader("x-upsert", "true");
                        xhr.setRequestHeader("cache-control", "3600");
                        if (file.type) xhr.setRequestHeader("content-type", file.type);
                    }

                    // The key fix: a real, enforced timeout on the request itself.
                    xhr.timeout = UPLOAD_TIMEOUT_MS;

                    xhr.upload.onprogress = (e) => {
                        if (gen !== genRef.current || !e.lengthComputable) return;
                        setState((prev) => ({
                            ...prev,
                            progress: Math.round((e.loaded / e.total) * 100),
                        }));
                    };

                    // Terminal-failure handler shared by error/timeout/non-2xx. Clears
                    // the ref, drops out silently if superseded, otherwise resets state
                    // and fires onError. Always resolves (never rejects) so callers that
                    // `await upload()` don't need a try/catch.
                    const failWith = (message: string) => {
                        if (xhrRef.current === xhr) xhrRef.current = null;
                        if (gen !== genRef.current) {
                            resolve("");
                            return;
                        }
                        setState({ progress: 0, isUploading: false, error: message });
                        onErrorRef.current?.(new Error(message));
                        resolve("");
                    };

                    xhr.onload = async () => {
                        if (xhrRef.current === xhr) xhrRef.current = null;
                        if (gen !== genRef.current) {
                            resolve("");
                            return;
                        }

                        if (xhr.status >= 200 && xhr.status < 300) {
                            let resolvedUrl = "";
                            if (endpoint) {
                                try {
                                    const body = JSON.parse(xhr.responseText);
                                    resolvedUrl = body?.url || "";
                                } catch {
                                    failWith("Invalid response from upload server.");
                                    return;
                                }
                                if (!resolvedUrl) {
                                    failWith("Upload succeeded but no image URL was returned.");
                                    return;
                                }
                            } else {
                                const {
                                    data: { publicUrl },
                                } = supabaseRef.current.storage.from(bucket).getPublicUrl(path);
                                resolvedUrl = publicUrl;
                            }

                            setState({ progress: 100, isUploading: false, error: null });
                            onSuccessRef.current?.(resolvedUrl);
                            resolve(resolvedUrl);
                            return;
                        }

                        // If access token expired mid-session, refresh once and retry
                        if (xhr.status === 401 && allowRefreshRetry) {
                            const { token: refreshedToken } = await getValidAccessToken(true);
                            if (gen !== genRef.current) {
                                resolve("");
                                return;
                            }
                            if (refreshedToken) {
                                resolve(await sendUploadRequest(refreshedToken, false));
                                return;
                            }
                        }

                        // Surface the storage/API error message when present
                        let message = `Upload failed (${xhr.status}). Please try again.`;
                        try {
                            const body = JSON.parse(xhr.responseText);
                            if (body?.error) message = body.error;
                            else if (body?.message) message = body.message;
                        } catch {
                            /* non-JSON error body — keep the generic message */
                        }
                        setState({ progress: 0, isUploading: false, error: message });
                        onErrorRef.current?.(new Error(message));
                        resolve("");
                    };

                    xhr.onerror = () =>
                        failWith("Network error during upload. Please check your connection and try again.");
                    xhr.ontimeout = () =>
                        failWith("Upload timed out. Please check your connection and try again.");
                    // Abort is user- or supersede-initiated; abort()/the new upload
                    // already own state, so just settle the promise cleanly.
                    xhr.onabort = () => {
                        if (xhrRef.current === xhr) xhrRef.current = null;
                        resolve("");
                    };

                    if (endpoint) {
                        const formData = new FormData();
                        formData.append("file", file);
                        formData.append("bucket", bucket);
                        xhr.send(formData);
                    } else {
                        xhr.send(file);
                    }
                });
            };

            return sendUploadRequest(initialToken, true);
        },
        [bucket, endpoint, getValidAccessToken],
    );

    const abort = useCallback(() => {
        // Advance gen before aborting so any callback that fires during abort()
        // sees the new generation and bails out.
        genRef.current++;
        if (xhrRef.current) {
            xhrRef.current.abort();
            xhrRef.current = null;
        }
        setState({ progress: 0, isUploading: false, error: null });
    }, []);

    const reset = useCallback(() => {
        setState({ progress: 0, isUploading: false, error: null });
    }, []);

    return {
        upload,
        abort,
        reset,
        progress: state.progress,
        isUploading: state.isUploading,
        error: state.error,
    };
}
