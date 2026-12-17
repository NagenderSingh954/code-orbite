"use client"
import React, { useEffect, useRef, useState } from 'react'
import {
  Group,
  Panel,
  Separator,
} from "react-resizable-panels";
import { Code2, Eye, NotebookPen, Terminal as TerminalIcon, Users } from "lucide-react";
import { Navbar } from '../components/roompage/Navbar.tsx';
import Notepad from '../components/notepad/Notepad.tsx';
import MonacoEditor from '../components/editor';
import Preview from '../components/preview/index.tsx';
import HtmlProvider from '../context/Providet.tsx';
import Terminal from '../components/Terminal.tsx';
import { useParams } from 'react-router-dom';
import socket from '../utils/socket.ts';
import { ROOM_EVENTS, StreamServiceMsg, USER_EVENTS } from '../constent/socketEvent.ts';
import ParticipantLog from '../components/Communication/index.tsx';
import { usePeer } from '../hooks/usePeer.tsx';

type MobileTab = "code" | "preview" | "notes" | "terminal" | "call";

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia(query).matches : false
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia(query);
    const onChange = (event: MediaQueryListEvent) => setMatches(event.matches);

    setMatches(mediaQuery.matches);
    mediaQuery.addEventListener("change", onChange);

    return () => mediaQuery.removeEventListener("change", onChange);
  }, [query]);

  return matches;
}



function RoomPage() {
  const { roomId } = useParams()
  const {
    stopMedia,
    stream,
    getMedia,
    createPeer,
    remoteStreams,
    peersRef,
    handleIncomingSignal
  } = usePeer();
  const hasJoinedRoom = useRef(false);
  const [mediaReady, setMediaReady] = useState(false);
  const [activeMobileTab, setActiveMobileTab] = useState<MobileTab>("code");

  const isMobile = useMediaQuery("(max-width: 767px)");
  const isLargeScreen = useMediaQuery("(min-width: 1024px)");

  useEffect(() => {
    let active = true;
    getMedia().finally(() => {
      if (active) {
        setMediaReady(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleUserJoined = ({ userId, name }: { userId: string; name?: string }) => {
      // Destroy any stale peer if this participant reconnected/refreshed
      const oldPeer = peersRef.current.get(userId);
      if (oldPeer) {
        peersRef.current.delete(userId);
        if (!oldPeer.destroyed) {
          oldPeer.destroy();
        }
      }
      createPeer(userId, true, name);
    };

    const handleSignal = ({
      senderUserID,
      signal,
      name,
    }: {
      senderUserID: string;
      signal: any;
      name?: string;
    }) => {
      console.log("Received signal from:", senderUserID, "name:", name);

      let peer = peersRef.current.get(senderUserID);

      if (!peer || peer.destroyed) {
        if (peer) peersRef.current.delete(senderUserID);
        console.log("Creating receiver peer for:", senderUserID);
        peer = createPeer(senderUserID, false, name);
      }

      console.log("Passing signal to peer.signal()");
      peer.signal(signal);
    };


    socket.on(USER_EVENTS.USER_JOINED, handleUserJoined);
    socket.on(StreamServiceMsg.SIGNAL, handleSignal)


    return () => {
      socket.off(USER_EVENTS.USER_JOINED, handleUserJoined);
      socket.off(StreamServiceMsg.SIGNAL, handleSignal)

    };
  }, [createPeer, peersRef]);
  useEffect(() => {
    if (!mediaReady || hasJoinedRoom.current) return;

    const participantId = sessionStorage.getItem("devmeet_participant");
    const name = sessionStorage.getItem("devmeet_name");
    const storedRoomId = sessionStorage.getItem("roomId");

    const currentRoomId = roomId || storedRoomId;

    if (!currentRoomId || !participantId || !name) return;

    const handleConnect = () => {
      if (hasJoinedRoom.current) return;
      hasJoinedRoom.current = true;

      console.log("Socket connected. Joining room...");


      socket.emit(ROOM_EVENTS.JOIN_ROOM, {
        roomId: currentRoomId,
        participantId,
        name
      });
    };

    if (socket.connected) {
      handleConnect();
    } else {
      socket.once("connect", handleConnect);
      socket.connect();
    }

    return () => {
      socket.off("connect", handleConnect);
    };
  }, [mediaReady, roomId])





  const mobileTabs: { id: MobileTab; label: string; icon: typeof Code2; badge?: number }[] = [
    { id: "code", label: "Code", icon: Code2 },
    { id: "preview", label: "Preview", icon: Eye },
    { id: "notes", label: "Notes", icon: NotebookPen },
    { id: "terminal", label: "Terminal", icon: TerminalIcon },
    {
      id: "call",
      label: "Call",
      icon: Users,
      badge: remoteStreams.size > 0 ? remoteStreams.size + 1 : undefined,
    },
  ];

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-gray-950 text-white">
      <Navbar />
      <div className="min-h-0 flex-1 w-full">
        {isMobile ? (
          <div className="flex h-full w-full flex-col">
            <div className="min-h-0 flex-1 p-1.5">
              <HtmlProvider>
                <div className={activeMobileTab === "code" ? "h-full w-full rounded-lg bg-gray-900 overflow-hidden" : "hidden"}>
                  <MonacoEditor />
                </div>

                <div className={activeMobileTab === "preview" ? "h-full w-full rounded-lg bg-gray-900 overflow-hidden" : "hidden"}>
                  <Preview />
                </div>

                <div className={activeMobileTab === "notes" ? "h-full w-full rounded-lg bg-gray-900 overflow-hidden" : "hidden"}>
                  <Notepad />
                </div>

                <div className={activeMobileTab === "terminal" ? "h-full w-full rounded-lg bg-gray-800 overflow-hidden" : "hidden"}>
                  <Terminal />
                </div>

                <div className={activeMobileTab === "call" ? "h-full w-full rounded-lg bg-gray-900 p-3 overflow-hidden" : "hidden"}>
                  <ParticipantLog />
                </div>
              </HtmlProvider>
            </div>

            <nav
              aria-label="Workspace sections"
              className="grid shrink-0 grid-cols-5 border-t border-gray-800 bg-[#252526]"
            >
              {mobileTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeMobileTab === tab.id;

                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveMobileTab(tab.id)}
                    className={`relative flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition-colors ${
                      isActive
                        ? "text-blue-400 bg-white/5"
                        : "text-gray-400 hover:text-gray-200"
                    }`}
                  >
                    <div className="relative">
                      <Icon className="size-4" />
                      {tab.badge !== undefined && (
                        <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-semibold text-white">
                          {tab.badge}
                        </span>
                      )}
                    </div>
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        ) : (
          <Group orientation="horizontal">
            <Panel defaultSize="20%" minSize="12%">
              <div className="h-full rounded-lg bg-gray-900 overflow-hidden">
                <Notepad />
              </div>
            </Panel>

            <Separator className="w-[1px] cursor-col-resize hover:bg-blue-500" />

            <Panel defaultSize="60%" minSize="30%">
              <Group orientation="vertical">
                <HtmlProvider>
                  <Panel defaultSize="75%" minSize="17%">
                    <Group orientation={isLargeScreen ? "horizontal" : "vertical"}>
                      <Panel defaultSize="50%" minSize="15%">
                        <div className="h-full rounded-lg bg-gray-900 overflow-hidden">
                          <MonacoEditor />
                        </div>
                      </Panel>
                      <Separator
                        className={
                          isLargeScreen
                            ? "w-0.5 cursor-col-resize hover:bg-blue-500"
                            : "h-0.5 cursor-row-resize hover:bg-blue-500"
                        }
                      />
                      <Panel defaultSize="50%" minSize="15%">
                        <div className="h-full rounded-lg bg-gray-900 overflow-hidden">
                          <Preview />
                        </div>
                      </Panel>
                    </Group>
                  </Panel>

                  <Separator className="h-0.5 cursor-row-resize hover:bg-blue-500" />

                  <Panel defaultSize="25%" minSize="17%">
                    <div className="h-full rounded-lg bg-gray-800 overflow-hidden">
                      <Terminal />
                    </div>
                  </Panel>
                </HtmlProvider>
              </Group>
            </Panel>

            <Separator className="w-0.5 cursor-col-resize hover:bg-blue-500" />

            <Panel defaultSize="20%" minSize="12%">
              <div className="h-full rounded-lg bg-gray-900 p-4">
                <ParticipantLog />
              </div>
            </Panel>
          </Group>
        )}
      </div>
    </div>
  )
}

export { RoomPage }