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
    onSuccess?: (publicUrl: string) => void;
    onError?: (error: Error) => void;
}

interface UploadState {
    progress: number;
    isUploading: boolean;
    error: string | null;
}

export function useSupabaseUpload({ bucket, onSuccess, onError }: UseSupabaseUploadOptions) {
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

    // Singleton Supabase client — only used to read the cached JWT and to build
    // the public URL. Recreating it inside deps caused an infinite render loop.
    const supabaseRef = useRef(createClient());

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

            // Read the cached JWT to authorise the upload. This is the single most
            // important guard in the hook: getSession() acquires a navigator.locks
            // lock to coordinate token refresh, and on mobile browsers (and across
            // multiple tabs) that lock can DEADLOCK — a known supabase-js failure
            // mode. When it hangs, the await below never resolves, so isUploading
            // freezes on true AND the caller's in-progress guard never releases,
            // which is exactly what made an upload work once and then be impossible
            // to retry without a full page reload. The xhr.timeout further down only
            // covers the network request, not this await, so we race getSession()
            // against a hard timeout and turn any hang into a clean, retryable error.
            let token: string;
            try {
                const sessionResult = await Promise.race([
                    supabaseRef.current.auth.getSession(),
                    new Promise<never>((_, reject) =>
                        setTimeout(() => reject(new Error("SESSION_TIMEOUT")), SESSION_TIMEOUT_MS),
                    ),
                ]);

                if (gen !== genRef.current) return; // superseded while awaiting

                const session = sessionResult.data.session;
                if (!session?.access_token) {
                    setState({ progress: 0, isUploading: false, error: "Not authenticated." });
                    onErrorRef.current?.(new Error("Not authenticated. Please log in again."));
                    return;
                }
                token = session.access_token;
            } catch {
                if (gen !== genRef.current) return;
                setState({ progress: 0, isUploading: false, error: "Session check failed." });
                onErrorRef.current?.(
                    new Error(
                        "Could not verify your session. Please refresh the page and try again.",
                    ),
                );
                return;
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

            return new Promise<string>((resolve) => {
                const xhr = new XMLHttpRequest();
                xhrRef.current = xhr;

                xhr.open("POST", uploadUrl(bucket, path));
                // Both headers mirror what supabase-js sends, so the storage gateway
                // authorises the request exactly as the SDK would.
                xhr.setRequestHeader("authorization", `Bearer ${token}`);
                xhr.setRequestHeader("apikey", ANON_KEY);
                xhr.setRequestHeader("x-upsert", "true");
                xhr.setRequestHeader("cache-control", "3600");
                if (file.type) xhr.setRequestHeader("content-type", file.type);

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

                xhr.onload = () => {
                    if (xhrRef.current === xhr) xhrRef.current = null;
                    if (gen !== genRef.current) {
                        resolve("");
                        return;
                    }

                    if (xhr.status >= 200 && xhr.status < 300) {
                        const {
                            data: { publicUrl },
                        } = supabaseRef.current.storage.from(bucket).getPublicUrl(path);
                        setState({ progress: 100, isUploading: false, error: null });
                        onSuccessRef.current?.(publicUrl);
                        resolve(publicUrl);
                        return;
                    }

                    // Surface the storage API's own error message when present
                    // (e.g. mime-type not allowed, file too large, RLS denial).
                    let message = `Upload failed (${xhr.status}). Please try again.`;
                    try {
                        const body = JSON.parse(xhr.responseText);
                        if (body?.message) message = body.message;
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

                xhr.send(file);
            });
        },
        [bucket],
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
