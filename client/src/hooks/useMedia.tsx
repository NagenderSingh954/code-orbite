
import { useState, useRef, useCallback, useEffect } from "react";

export interface MediaDeviceOption {
    id: string;
    name: string;
}

export interface MediaErrorInfo {
    type: "camera" | "mic" | "speaker" | "media";
    title: string;
    message: string;
    timestamp: number;
}

const DEVICE_FALLBACK_LABELS: Record<MediaDeviceKind, string> = {
    videoinput: "Camera",
    audioinput: "Microphone",
    audiooutput: "Speaker",
};

const ERROR_TITLES: Record<MediaErrorInfo["type"], { denied: string; fallback: string }> = {
    camera: { denied: "Camera permission denied", fallback: "Camera error" },
    mic: { denied: "Microphone permission denied", fallback: "Microphone error" },
    speaker: { denied: "Speaker permission denied", fallback: "Speaker error" },
    media: { denied: "Media permission denied", fallback: "Media access error" },
};

const PERMISSION_DENIED_MESSAGES: Record<MediaErrorInfo["type"], string> = {
    camera: "Camera permission was denied. Please allow camera access in your browser settings.",
    mic: "Microphone permission was denied. Please allow microphone access in your browser settings.",
    speaker: "Speaker access was denied by your browser.",
    media: "Camera or microphone permission was denied. Please allow access in your browser settings.",
};

function buildMediaError(type: MediaErrorInfo["type"], err: unknown): MediaErrorInfo {
    const isDenied =
        err instanceof DOMException &&
        (err.name === "NotAllowedError" || err.name === "PermissionDeniedError");

    if (isDenied) {
        return {
            type,
            title: ERROR_TITLES[type].denied,
            message: PERMISSION_DENIED_MESSAGES[type],
            timestamp: Date.now(),
        };
    }

    return {
        type,
        title: ERROR_TITLES[type].fallback,
        message: err instanceof Error ? err.message : `Unable to access ${type}`,
        timestamp: Date.now(),
    };
}

export default function useMediaStream() {
    const [stream, setStream] = useState<MediaStream | null>(null);
    const [error, setError] = useState<MediaErrorInfo | null>(null);
    const [loading, setLoading] = useState<boolean>(false);
    const streamRef = useRef<MediaStream | null>(null);
    const requestIdRef = useRef<number>(0);
    const testingStream = () => {
        const canvas = document.createElement("canvas");
    
        canvas.width = 640;
        canvas.height = 480;
    
        const ctx = canvas.getContext("2d")!;
    
        let x = 0;
    
        const draw = () => {
            ctx.fillStyle = "blue";
            ctx.fillRect(0, 0, 640, 480);
    
            ctx.fillStyle = "white";
            ctx.font = "30px Arial";
            ctx.fillText("DevMeet Test Stream", 100, 240);
    
            ctx.fillStyle = "yellow";
            ctx.fillRect(x, 300, 50, 50);
    
            x = (x + 3) % 640;
        };
    
        draw();
    
        const interval = setInterval(draw, 1000 / 30);
    
        const stream = canvas.captureStream(30);
    
        stream.getVideoTracks()[0].addEventListener("ended", () => {
            clearInterval(interval);
        });
    
        return stream;
    };
    const getDevicesByKind = useCallback(async (kind: MediaDeviceKind): Promise<MediaDeviceOption[]> => {
        try {
            if (!navigator.mediaDevices?.enumerateDevices) {
                return [];
            }

            const devices = await navigator.mediaDevices.enumerateDevices();
            const fallbackLabel = DEVICE_FALLBACK_LABELS[kind];

            return devices
                .filter(device => device.kind === kind)
                .map((device, index) => ({
                    id: device.deviceId || `${kind}-${index}`,
                    name: device.label || `${fallbackLabel} ${index + 1}`,
                }));
        } catch (err) {
            const errorType: MediaErrorInfo["type"] =
                kind === "videoinput" ? "camera" : kind === "audioinput" ? "mic" : "speaker";
            setError(buildMediaError(errorType, err));
            return [];
        }
    }, []);

    const getCamerasDetail = useCallback(() => getDevicesByKind("videoinput"), [getDevicesByKind]);
    const getMicsDetail = useCallback(() => getDevicesByKind("audioinput"), [getDevicesByKind]);
    const getSpeakersDetail = useCallback(() => getDevicesByKind("audiooutput"), [getDevicesByKind]);

    const reportMediaError = useCallback((type: MediaErrorInfo["type"], err: unknown) => {
        setError(buildMediaError(type, err));
    }, []);

    const startTrackByKind = useCallback(async (kind: "video" | "audio", deviceId?: string) => {
        const requestId = ++requestIdRef.current;
        const errorType: MediaErrorInfo["type"] = kind === "video" ? "camera" : "mic";

        try {
            setLoading(true);
            setError(null);

            const constraint = deviceId ? { deviceId: { exact: deviceId } } : true;
            const mediaStream = await navigator.mediaDevices.getUserMedia(
                kind === "video" ? { video: constraint } : { audio: constraint }
            );

            if (requestId !== requestIdRef.current) {
                mediaStream.getTracks().forEach(track => track.stop());
                return null;
            }

            const existing = streamRef.current;
            const oldTracksOfKind = existing
                ? kind === "video" ? existing.getVideoTracks() : existing.getAudioTracks()
                : [];
            oldTracksOfKind.forEach(track => track.stop());

            const keptOtherTracks = existing
                ? (kind === "video" ? existing.getAudioTracks() : existing.getVideoTracks())
                    .filter(track => track.readyState === "live")
                : [];

            const combined = new MediaStream([
                ...keptOtherTracks,
                ...mediaStream.getTracks(),
            ]);

            streamRef.current = combined;
            setStream(combined);
            return combined;
        } catch (err) {
            if (requestId !== requestIdRef.current) {
                return null;
            }

            setError(buildMediaError(errorType, err));
            return null;
        } finally {
            setLoading(false);
        }
    }, []);

    const stopTrackByKind = useCallback((kind: "video" | "audio") => {
        ++requestIdRef.current;
        const existing = streamRef.current;
        if (!existing) return;

        const tracksToStop = kind === "video" ? existing.getVideoTracks() : existing.getAudioTracks();
        tracksToStop.forEach(track => track.stop());

        const remainingTracks = (kind === "video" ? existing.getAudioTracks() : existing.getVideoTracks())
            .filter(track => track.readyState === "live");

        if (remainingTracks.length > 0) {
            const updated = new MediaStream(remainingTracks);
            streamRef.current = updated;
            setStream(updated);
        } else {
            streamRef.current = null;
            setStream(null);
        }
    }, []);

    const startCamera = useCallback((deviceId?: string) => startTrackByKind("video", deviceId), [startTrackByKind]);
    const stopCamera = useCallback(() => stopTrackByKind("video"), [stopTrackByKind]);
    const startMic = useCallback((deviceId?: string) => startTrackByKind("audio", deviceId), [startTrackByKind]);
    const stopMic = useCallback(() => stopTrackByKind("audio"), [stopTrackByKind]);

    const getMedia = useCallback(async () => {
        const requestId = ++requestIdRef.current;

        try {
            setLoading(true);
            setError(null);

            let mediaStream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: true
            });

            if (requestId !== requestIdRef.current) {
                mediaStream.getTracks().forEach(track => track.stop());
                return null;
            }

            streamRef.current?.getTracks().forEach(track => track.stop());
            streamRef.current = mediaStream;
            setStream(mediaStream)
            return mediaStream

        } catch (err) {
            if (requestId !== requestIdRef.current) {
                return null;
            }

            setError(buildMediaError("media", err));

            return null;
        } finally {
            setLoading(false)
        }
    }, [])
    // const getMedia = useCallback(async () => {
    //     streamRef.current?.getTracks().forEach(track => track.stop());
    //     const media = testingStream();

    //     streamRef.current = media;
    //     setStream(media);

    //     return media;
    // }, []);
    const stopMedia = useCallback(() => {
        ++requestIdRef.current;
        streamRef.current?.getTracks().forEach(track => track.stop());

        streamRef.current = null;
        
        setStream(null);
    }, [])
    useEffect(() => {
        return () => {
            ++requestIdRef.current;
            streamRef.current?.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        };
    }, [])

    return {
        stream,
        loading,
        error,
        getMedia,
        stopMedia,
        startCamera,
        stopCamera,
        startMic,
        stopMic,
        reportMediaError,
        getCamerasDetail,
        getMicsDetail,
        getSpeakersDetail,
    };
}
