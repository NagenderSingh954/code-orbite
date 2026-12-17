import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, VideoIcon, VideoOff } from "lucide-react";
import { usePeer } from "../../hooks/usePeer";
import useMediaStream from "../../hooks/useMedia";
import { getInitialsName } from "../../utils/name";

import MediaOptions from "./MediaOptions.tsx";
import type { RemoteUser } from "../../context/PeerProvider.tsx";

function hasLiveTrack(targetStream: MediaStream | null, kind: "video" | "audio"): boolean {
    return Boolean(
        targetStream &&
            (kind === "video"
                ? targetStream.getVideoTracks()
                : targetStream.getAudioTracks()
            ).some(track => track.readyState === "live" && track.enabled)
    );
}

interface ParticipantTileProps {
    stream: MediaStream | null;
    name: string;
    muted?: boolean;
    isSelf?: boolean;
    isCameraOn?: boolean;
    isMicOn?: boolean;
    trackVersion?: number;
    speakerId?: string | null;
    onAudioOutputError?: (err: unknown) => void;
}

function ParticipantTile({
    stream,
    name,
    muted = false,
    isSelf = false,
    isCameraOn,
    isMicOn,
    trackVersion = 0,
    speakerId = null,
    onAudioOutputError,
}: ParticipantTileProps) {
    const videoRef = useRef<HTMLVideoElement>(null);

    const hasVideoStream = hasLiveTrack(stream, "video");
    const cameraActive = isCameraOn ?? hasVideoStream;
    const micActive = isMicOn ?? hasLiveTrack(stream, "audio");
    const showVideo = Boolean(stream && cameraActive && hasVideoStream);

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        video.srcObject = stream ?? null;

        if (stream) {
            video.play().catch(err => {
                console.error("Video playback error:", err);
            });
        }

        return () => {
            video.srcObject = null;
        };
    }, [stream, showVideo, trackVersion]);

    useEffect(() => {
        if (isSelf || !speakerId) return;

        const video = videoRef.current as (HTMLVideoElement & {
            setSinkId?: (sinkId: string) => Promise<void>;
        }) | null;

        if (!video || typeof video.setSinkId !== "function") return;

        video.setSinkId(speakerId).catch(err => {
            onAudioOutputError?.(err);
        });
    }, [isSelf, speakerId, stream, onAudioOutputError]);

    const displayName = getInitialsName(name, true);

    return (
        <div className="relative aspect-video bg-black rounded-lg overflow-hidden flex items-center justify-center">
            <video
                ref={videoRef}
                autoPlay
                muted={muted}
                playsInline
                className={showVideo ? "h-full w-full object-cover" : "hidden"}
            />

            {!showVideo && (
                <div className="w-14 h-14 rounded-full bg-blue-600 flex items-center justify-center text-white text-xl">
                    {getInitialsName(name)}
                </div>
            )}

            <div className="absolute top-2 right-2 flex items-center gap-1.5">
                <span
                    aria-label={cameraActive ? "Camera on" : "Camera off"}
                    className="rounded-full bg-black/60 p-1.5"
                >
                    {cameraActive ? (
                        <VideoIcon className="size-3.5 text-green-400" />
                    ) : (
                        <VideoOff className="size-3.5 text-red-400" />
                    )}
                </span>
                <span
                    aria-label={micActive ? "Microphone on" : "Microphone off"}
                    className="rounded-full bg-black/60 p-1.5"
                >
                    {micActive ? (
                        <Mic className="size-3.5 text-green-400" />
                    ) : (
                        <MicOff className="size-3.5 text-red-400" />
                    )}
                </span>
            </div>

            <span className="absolute bottom-2 left-3 rounded bg-black/50 px-1.5 py-0.5 text-white text-sm">
                {isSelf ? `${displayName} (You)` : displayName}
            </span>
        </div>
    );
}

function ParticipantLog() {
    const [name, setName] = useState("");

    const {
        stream,
        getMedia,
        remoteStreams,
        speakerEnabled,
        selectedSpeakerId,
        reportMediaError,
    } = usePeer();
    const { getCamerasDetail } = useMediaStream();

    const [camera, setCamera] = useState(() => hasLiveTrack(stream, "video"));
    const [mic, setMic] = useState(() => hasLiveTrack(stream, "audio"));

    useEffect(() => {
        setCamera(hasLiveTrack(stream, "video"));
        setMic(hasLiveTrack(stream, "audio"));
    }, [stream]);

    useEffect(() => {
        getCamerasDetail();
        let permissionStatus: PermissionStatus;

        const listenPermission = async () => {
            try {
                permissionStatus = await navigator.permissions.query({
                    name: "camera" as PermissionName
                });

                permissionStatus.onchange = async () => {
                    console.log("Camera permission:", permissionStatus.state);

                    if (permissionStatus.state === "granted") {
                        await getMedia();
                    }

                    // if (permissionStatus.state === "denied") {
                    //     stopCamera();
                    // }
                };

            } catch (error) {
                console.error("Permission API error:", error);
            }
        };

        listenPermission();
        return () => {
            if (permissionStatus) {
                permissionStatus.onchange = null;
            }
        };
    }, []);

    useEffect(() => {
        console.log("This is the remort Stream we are using ", remoteStreams);
    }, [remoteStreams]);

    useEffect(() => {
        const rawName = sessionStorage.getItem("devmeet_name") || "US";
        setName(getInitialsName(rawName, true));
    }, []);

    return (
        <div className="flex h-full w-full flex-col pb-6">
            <div className="min-h-0 flex-1 w-full overflow-y-auto">
                <div className="grid w-full grid-cols-[repeat(auto-fill,minmax(min(100%,210px),1fr))] auto-rows-max content-start gap-3 py-2">
                    <ParticipantTile
                        stream={stream}
                        name={name || "You"}
                        muted
                        isSelf
                        isCameraOn={camera}
                        isMicOn={mic}
                    />

                    {Array.from(remoteStreams.entries()).map(
                        ([userId, remoteUser]: [string, RemoteUser]) => (
                            <ParticipantTile
                                key={userId}
                                stream={remoteUser.remoteStream ?? null}
                                name={remoteUser.name}
                                muted={!speakerEnabled}
                                isCameraOn={remoteUser.isCameraOn}
                                isMicOn={remoteUser.isMicOn}
                                trackVersion={remoteUser.trackVersion}
                                speakerId={selectedSpeakerId}
                                onAudioOutputError={(err) => reportMediaError("speaker", err)}
                            />
                        )
                    )}
                </div>
            </div>

            <MediaOptions
                camera={camera}
                setCamera={setCamera}
                mic={mic}
                setMic={setMic}
            />
        </div>
    );
}

export default ParticipantLog;