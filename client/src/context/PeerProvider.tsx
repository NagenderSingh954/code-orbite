
import {
    createContext,
    useCallback,
    useEffect,
    useRef,
    useState,
    type ReactNode,
    type RefObject
} from "react";

import Peer from "simple-peer";
import type { Instance, SignalData } from "simple-peer";
import useMediaStream, { type MediaErrorInfo } from "../hooks/useMedia.tsx";
import type { Socket } from "socket.io-client";
import { StreamServiceMsg } from "../constent/socketEvent.ts";

interface PeerContextType {
    stream: MediaStream | null;
    mediaError: MediaErrorInfo | null;
    getMedia: () => Promise<MediaStream | null>;
    stopMedia: () => void;
    startCamera: (deviceId?: string) => Promise<MediaStream | null>;
    stopCamera: () => void;
    startMic: (deviceId?: string) => Promise<MediaStream | null>;
    stopMic: () => void;
    speakerEnabled: boolean;
    setSpeakerEnabled: (enabled: boolean) => void;
    selectedSpeakerId: string | null;
    setSelectedSpeakerId: (deviceId: string | null) => void;
    reportMediaError: (type: MediaErrorInfo["type"], err: unknown) => void;
    remoteStreams: Map<string, RemoteUser>;
    peersRef: RefObject<Map<string, Instance>>;

    createPeer: (userId: string, initiator: boolean, name?: string) => Instance;
    handleIncomingSignal: (incomingSignal: SignalData, userId: string, name?: string) => void;
}
export interface RemoteUser {
    remoteStream?: MediaStream;
    name: string;
    isCameraOn?: boolean;
    isMicOn?: boolean;
    trackVersion?: number;
}

type SentTrackEntry = {
    senderKeyTrack: MediaStreamTrack;
    senderStream: MediaStream;
    activeTrack: MediaStreamTrack | null;
};

type PeerSentTracks = {
    video?: SentTrackEntry;
    audio?: SentTrackEntry;
};

function getLiveTrack(targetStream: MediaStream | null, kind: "video" | "audio"): MediaStreamTrack | null {
    if (!targetStream) return null;
    const tracks = kind === "video" ? targetStream.getVideoTracks() : targetStream.getAudioTracks();
    return tracks.find(track => track.readyState === "live" && track.enabled) ?? null;
}

export const PeerContext = createContext<PeerContextType | null>(null);

interface PeerProviderProps {
    children: ReactNode;
    socket: Socket;
}


const PeerProvider = ({ children, socket }: PeerProviderProps) => {
    const {
        stream,
        error: mediaError,
        getMedia,
        stopMedia,
        startCamera,
        stopCamera,
        startMic,
        stopMic,
        reportMediaError,
    } = useMediaStream();
    const [speakerEnabled, setSpeakerEnabled] = useState(true);
    const [selectedSpeakerId, setSelectedSpeakerId] = useState<string | null>(null);
    const [remoteStreams, setRemoteStreams] = useState<Map<string, RemoteUser>>(
        new Map()
    );

    const peersRef = useRef<Map<string, Instance>>(new Map());
    const streamRef = useRef<MediaStream | null>(stream);
    streamRef.current = stream;

    const sentTracksRef = useRef<WeakMap<Instance, PeerSentTracks>>(new WeakMap());

    const handleRemoteStream = useCallback(
        (
            userId: string,
            name?: string,
            remoteStream?: MediaStream,
            mediaState?: { camera?: boolean; mic?: boolean },
            bumpTrackVersion?: boolean
        ) => {
            setRemoteStreams(prev => {
                const updated = new Map(prev);
                const existing = updated.get(userId);

                updated.set(userId, {
                    name: name || existing?.name || userId,
                    remoteStream: remoteStream || existing?.remoteStream,
                    isCameraOn: mediaState?.camera ?? existing?.isCameraOn,
                    isMicOn: mediaState?.mic ?? existing?.isMicOn,
                    trackVersion: bumpTrackVersion
                        ? (existing?.trackVersion ?? 0) + 1
                        : existing?.trackVersion ?? 0,
                });

                return updated;
            });
        },
        []
    );

    // Listen for remote media state updates (camera / mic toggled) over Socket.IO
    useEffect(() => {
        const handleMediaState = ({
            userId,
            camera,
            mic,
        }: {
            userId: string;
            camera: boolean;
            mic: boolean;
        }) => {
            handleRemoteStream(userId, undefined, undefined, { camera, mic }, true);
        };

        socket.on(StreamServiceMsg.MEDIA_STATE, handleMediaState);
        return () => {
            socket.off(StreamServiceMsg.MEDIA_STATE, handleMediaState);
        };
    }, [socket, handleRemoteStream]);

    // Sync local stream track additions/removals/replacements to all active peers without requiring page refresh
    useEffect(() => {
        const currentVideo = getLiveTrack(stream, "video");
        const currentAudio = getLiveTrack(stream, "audio");
        const cameraOn = Boolean(currentVideo);
        const micOn = Boolean(currentAudio);

        const syncTrackKind = (
            peer: Instance,
            sent: PeerSentTracks,
            kind: "video" | "audio",
            nextTrack: MediaStreamTrack | null
        ) => {
            const entry = sent[kind];

            try {
                if (!entry) {
                    if (nextTrack && stream) {
                        peer.addTrack(nextTrack, stream);
                        sent[kind] = {
                            senderKeyTrack: nextTrack,
                            senderStream: stream,
                            activeTrack: nextTrack,
                        };
                    }
                    return;
                }

                if (nextTrack === entry.activeTrack) return;

                if (nextTrack) {
                    peer.replaceTrack(entry.senderKeyTrack, nextTrack, entry.senderStream);
                    entry.senderKeyTrack = nextTrack;
                    entry.activeTrack = nextTrack;
                } else if (entry.activeTrack) {
                    peer.replaceTrack(
                        entry.senderKeyTrack,
                        null as unknown as MediaStreamTrack,
                        entry.senderStream
                    );
                    entry.activeTrack = null;
                }
            } catch (err) {
                console.error(`Failed to sync ${kind} track on peer:`, err);
            }
        };

        peersRef.current.forEach((peer) => {
            if (peer.destroyed) return;

            let sent = sentTracksRef.current.get(peer);
            if (!sent) {
                sent = {};
                sentTracksRef.current.set(peer, sent);
            }

            syncTrackKind(peer, sent, "video", currentVideo);
            syncTrackKind(peer, sent, "audio", currentAudio);

            if (peer.connected) {
                try {
                    peer.send(JSON.stringify({ type: "media-state", camera: cameraOn, mic: micOn }));
                } catch {
                    // Ignore transient data channel errors
                }
            }
        });

        if (socket.connected) {
            socket.emit(StreamServiceMsg.MEDIA_STATE, { camera: cameraOn, mic: micOn });
        }
    }, [stream, socket]);

    const createPeer = useCallback((userId: string, initiator: boolean, name?: string) => {
        const existingPeer = peersRef.current.get(userId);

        if (existingPeer && !existingPeer.destroyed) {
            return existingPeer;
        }

        const currentStream = streamRef.current;

        const peer = new Peer({
            initiator,
            trickle: true,
            stream: currentStream ?? undefined
        });

        const initialVideo = getLiveTrack(currentStream, "video");
        const initialAudio = getLiveTrack(currentStream, "audio");
        if (currentStream) {
            sentTracksRef.current.set(peer, {
                video: initialVideo
                    ? { senderKeyTrack: initialVideo, senderStream: currentStream, activeTrack: initialVideo }
                    : undefined,
                audio: initialAudio
                    ? { senderKeyTrack: initialAudio, senderStream: currentStream, activeTrack: initialAudio }
                    : undefined,
            });
        }

        peersRef.current.set(userId, peer);
        peer.on("signal", (signal) => {
            socket.emit(StreamServiceMsg.SIGNAL, {
                userId,
                signal
            })  //sending this to ther server 
        })
        peer.on("connect", () => {
            console.log("CONNECTED:", userId);

            const activeStream = streamRef.current;
            const cameraOn = Boolean(getLiveTrack(activeStream, "video"));
            const micOn = Boolean(getLiveTrack(activeStream, "audio"));

            peer.send(JSON.stringify({ type: "media-state", camera: cameraOn, mic: micOn }));
            handleRemoteStream(userId, name);
        });
        peer.on("stream", (remortStream: MediaStream) => {
            console.log("Received the video Stream", remortStream)
            handleRemoteStream(userId, name, remortStream, undefined, true);
        })
        peer.on("track", (_track: MediaStreamTrack, remoteStream: MediaStream) => {
            handleRemoteStream(userId, name, remoteStream, undefined, true);
        });

        peer.on("data", (data) => {
            const raw = data.toString();
            try {
                const parsed = JSON.parse(raw);
                if (parsed?.type === "media-state") {
                    handleRemoteStream(
                        userId,
                        name,
                        undefined,
                        { camera: Boolean(parsed.camera), mic: Boolean(parsed.mic) },
                        true
                    );
                    return;
                }
            } catch {
                // Non-JSON message
            }
            console.log("Received:", raw);
        });
        peer.on("error", (err) => {
            console.error("Peer error:", userId, err);
        });

        peer.on("close", () => {
            console.log("Peer closed:", userId);
            if (peersRef.current.get(userId) === peer) {
                peersRef.current.delete(userId);
            }
            setRemoteStreams(prev => {
                if (!prev.has(userId)) return prev;
                const updated = new Map(prev);
                updated.delete(userId);
                return updated;
            });
        });

        return peer;

    }, [socket, handleRemoteStream]);




    const handleIncomingSignal = useCallback((
        incomingSignal: SignalData,
        userId: string
    ) => {
        if (!stream) {
            console.error("Media stream is not available");
            return;
        }

        const existingPeer = peersRef.current.get(userId);


        if (existingPeer) {
            existingPeer.signal(incomingSignal);
            return;
        }


        const newPeer = new Peer({
            initiator: false,
            stream,
            trickle: true
        });

        newPeer.on("signal", (signal) => {
            socket.emit(StreamServiceMsg.SIGNAL, {
                targetUserID: userId,
                signal
            });
        });

        newPeer.on("connect", () => {
            console.log(`Connected with ${userId}`);
        });

        newPeer.on("stream", (remoteStream) => {
            console.log(`Received stream from ${userId}`, remoteStream);
        });

        newPeer.on("error", (err) => {
            console.error(`Peer error with ${userId}:`, err);
        });

        newPeer.on("close", () => {
            peersRef.current.delete(userId);
        });

        peersRef.current.set(userId, newPeer);

        newPeer.signal(incomingSignal);

    }, [stream, socket]);

    return (
        <PeerContext.Provider
            value={{
                stream,
                mediaError,
                getMedia,
                stopMedia,
                startCamera,
                stopCamera,
                startMic,
                stopMic,
                speakerEnabled,
                setSpeakerEnabled,
                selectedSpeakerId,
                setSelectedSpeakerId,
                reportMediaError,
                peersRef,
                createPeer,
                handleIncomingSignal,
                remoteStreams,
                
            }}
        >
            {children}
        </PeerContext.Provider>
    );
};

export default PeerProvider;
