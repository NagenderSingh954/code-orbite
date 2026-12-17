import type { Server, Socket } from 'socket.io'
import { StreamServiceMsg } from '../constant/messages';


// interface handleSignalParameter{
//     io:Server,socket:Socket,rooms:Map<string, any>,{targetUserID,signal}:any
// }

const handleSignal = (io: Server, socket: Socket, rooms: Map<string, any>, { userId, signal }: any) => {
    const { roomId, participantId, name } = socket.data;
 


    const room = rooms.get(roomId)
    if (!room) return;
    const target = room.participant.get(userId);
    if (!target) return;


    io.to(target.socketId).emit(StreamServiceMsg.SIGNAL, {
        name,
        senderUserID: participantId,
        signal
    })
}

export { handleSignal }