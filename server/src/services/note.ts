import { NOTE_EVENTS } from "../constant/socketEvent";

export function handleNoteEmit(spell,socket,roomData){
    let roomId=socket.data.roomId;
    if(!roomId) return;
    roomData.get(roomId).note=spell
    socket.to(roomId).emit(NOTE_EVENTS.SENDNOTE,spell)
}