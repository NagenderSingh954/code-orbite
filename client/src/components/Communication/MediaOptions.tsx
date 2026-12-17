
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Toaster,toast } from "sonner";
import {
  Check,
  ChevronUp,
  Mic,
  MicOff,
  VideoIcon,
  VideoOff,
  Volume2,
  VolumeOff,
} from 'lucide-react';
import useMediaStream, { type MediaDeviceOption } from '../../hooks/useMedia';
import { usePeer } from '../../hooks/usePeer';

type ControlType = "camera" | "mic" | "speaker";

const MENU_TITLES: Record<ControlType, string> = {
  camera: "Select Camera",
  mic: "Select Microphone",
  speaker: "Select Speaker",
};

interface MediaOptionsProps {
  camera: boolean;
  setCamera: Dispatch<SetStateAction<boolean>>;
  mic: boolean;
  setMic: Dispatch<SetStateAction<boolean>>;
}

function MediaOptions({ camera, setCamera, mic, setMic }: MediaOptionsProps) {
  const { getCamerasDetail, getMicsDetail, getSpeakersDetail } = useMediaStream();
  const {
    mediaError,
    startCamera,
    stopCamera,
    startMic,
    stopMic,
    speakerEnabled,
    setSpeakerEnabled,
    selectedSpeakerId,
    setSelectedSpeakerId,
  } = usePeer();

  useEffect(() => {
    if (!mediaError) return;

    toast.error(mediaError.title, {
      duration: 3000,
      description: mediaError.message,
    });
  }, [mediaError]);

  const [openMenu, setOpenMenu] = useState<ControlType | null>(null);
  const [devices, setDevices] = useState<MediaDeviceOption[]>([]);
  const [loadingDevices, setLoadingDevices] = useState(false);
  const [selectedDevices, setSelectedDevices] = useState<Partial<Record<ControlType, string>>>({});

  const containerRef = useRef<HTMLDivElement>(null);
  const activeMenuRef = useRef<ControlType | null>(null);



  useEffect(() => {
    if (!openMenu) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        activeMenuRef.current = null;
        setOpenMenu(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        activeMenuRef.current = null;
        setOpenMenu(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenu]);

  const handleToggleMenu = async (
    type: ControlType,
    fetchDevices: () => Promise<MediaDeviceOption[]>
  ) => {
    if (openMenu === type) {
      activeMenuRef.current = null;
      setOpenMenu(null);
      return;
    }

    activeMenuRef.current = type;
    setOpenMenu(type);
    setLoadingDevices(true);
    setDevices([]);

    const list = await fetchDevices();

    if (activeMenuRef.current !== type) return;

    setDevices(list);
    setLoadingDevices(false);

    if (list.length > 0 && !selectedDevices[type]) {
      setSelectedDevices(prev => ({ ...prev, [type]: list[0].id }));
    }
  };

  const handleCameraToggle = async () => {
    if (camera) {
      setCamera(false);
      stopCamera();
      return;
    }

    const media = await startCamera(selectedDevices.camera);
    if (!media) {
      setCamera(false);
      return;
    }

    setCamera(true);
  };

  const handleMicToggle = async () => {
    if (mic) {
      setMic(false);
      stopMic();
      return;
    }

    const media = await startMic(selectedDevices.mic);
    if (!media) {
      setMic(false);
      return;
    }

    setMic(true);
  };

  const handleSpeakerToggle = () => {
    setSpeakerEnabled(!speakerEnabled);
  };

  const controls = [
    {
      name: "camera" as ControlType,
      label: "Toggle camera",
      menuLabel: "Select camera",
      active: camera,
      onClick: handleCameraToggle,
      activeIcon: VideoIcon,
      inactiveIcon: VideoOff,
      arrowAction: () => handleToggleMenu("camera", getCamerasDetail),
    },
    {
      name: "mic" as ControlType,
      label: "Toggle microphone",
      menuLabel: "Select microphone",
      active: mic,
      onClick: handleMicToggle,
      activeIcon: Mic,
      inactiveIcon: MicOff,
      arrowAction: () => handleToggleMenu("mic", getMicsDetail),
    },
    {
      name: "speaker" as ControlType,
      label: "Toggle speaker",
      menuLabel: "Select speaker",
      active: speakerEnabled,
      onClick: handleSpeakerToggle,
      activeIcon: Volume2,
      inactiveIcon: VolumeOff,
      arrowAction: () => handleToggleMenu("speaker", getSpeakersDetail),
    },
  ];

  return (
    <div ref={containerRef} className="relative flex shrink-0 pt-2 w-full justify-center gap-3 sm:gap-5">

      {openMenu && (
        <div
          role="menu"
          className="absolute bottom-full left-0 right-0 z-50 mx-auto mb-2 w-full max-w-[260px] rounded-lg border border-gray-700 bg-[#1e1e1e] p-1.5 text-white shadow-xl"
        >
          <div className="border-b border-gray-700/80 px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
            {MENU_TITLES[openMenu]}
          </div>

          <div className="mt-1 max-h-48 space-y-0.5 overflow-y-auto">
            {loadingDevices ? (
              <div className="px-2.5 py-2 text-xs text-gray-400">
                Loading devices...
              </div>
            ) : devices.length === 0 ? (
              <div className="px-2.5 py-2 text-xs text-gray-400">
                No devices found
              </div>
            ) : (
              devices.map((device) => {
                const isSelected =
                  openMenu === "speaker" && selectedSpeakerId
                    ? selectedSpeakerId === device.id
                    : selectedDevices[openMenu] === device.id;

                return (
                  <button
                    key={device.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSelected}
                    onClick={async () => {
                      setSelectedDevices(prev => ({ ...prev, [openMenu]: device.id }));
                      const currentMenu = openMenu;
                      activeMenuRef.current = null;
                      setOpenMenu(null);

                      if (currentMenu === "camera" && camera) {
                        await startCamera(device.id);
                      } else if (currentMenu === "mic" && mic) {
                        await startMic(device.id);
                      } else if (currentMenu === "speaker") {
                        setSelectedSpeakerId(device.id);
                      }
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                      isSelected
                        ? "bg-blue-600/20 text-blue-300"
                        : "text-gray-200 hover:bg-white/10"
                    }`}
                  >
                    <span className="truncate">{device.name}</span>
                    {isSelected && <Check size={14} className="shrink-0 text-blue-400" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {controls.map((control) => {
        const Icon = control.active
          ? control.activeIcon
          : control.inactiveIcon;
        const isMenuOpen = openMenu === control.name;

        return (
          <div key={control.name} className="flex flex-row h-10">
            <button
              type="button"
              aria-label={control.label}
              onClick={control.onClick}
              className={`${
                control.active
                  ? "bg-blue-400 hover:bg-[#1144e9]"
                  : "bg-[#252526] hover:bg-[#5d5d5f]"
              } cursor-pointer p-3 rounded-tl-md rounded-bl-md transition-colors`}
            >
              <Icon size={20} />
            </button>

            <button
              type="button"
              aria-label={control.menuLabel}
              aria-expanded={isMenuOpen}
              onClick={control.arrowAction}
              className="flex cursor-pointer items-center justify-center rounded-tr-md rounded-br-md bg-black px-1 text-center text-white transition-colors hover:bg-neutral-800"
            >
              <ChevronUp
                size={16}
                className={`transition-transform duration-200 ${isMenuOpen ? "rotate-180" : ""}`}
              />
            </button>
          </div>
        );
      })}
      <Toaster/>
    </div>
  );
}

export default MediaOptions;
