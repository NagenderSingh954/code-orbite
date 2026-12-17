
export enum ROOM_EVENTS {
    CREATE_ROOM = "create-room",
    JOIN_ROOM = "join-room",
    LEAVE_ROOM = "leave-room",
    ROOM_STATUS="room-status",
    ROOM_CREATED = "room-created",
    ROOM_JOINED = "room-joined",
    ROOM_LEFT = "room-left",
    ROOM_ERROR = "room-error",
    ROOM_EXIST="room-exist"
}

export enum USER_EVENTS {
    USER_JOINED = "user-joined",
    USER_LEFT = "user-left",
    USER_CONNECTED = "user-connected",
    USER_DISCONNECTED = "user-disconnected",
    USERS_LIST = "users-list",
}

export enum StreamServiceMsg {
  USER_READY = "P",
  STREAM_READY = "Q",
  SIGNAL = "R",
  STREAM = "S",
  USER_DISCONNECTED = "T",
  CAMERA_OFF = "U",
  MIC_STATE = "V",
  SPEAKER_STATE = "W",
  MEDIA_STATE = "X",
}


export enum NOTE_EVENTS {
    SPELLSEND = "spell",
    SENDNOTE="sendingNotes",
    NEWJOINNOTE = "sendNote",
}

export enum EDIOT_EVENT {
    UPDATE="update",
    NEWJOINEECODE="newjoineecode"
}