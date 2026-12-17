import express, { Request, Response, RequestHandler, NextFunction } from 'express'
import { createServer } from 'http'
import { Server } from "socket.io";
import 'dotenv/config';
import cors from "cors";
import { ApiResponce } from './utils/ApiResponce.ts';
import { corsOptions } from './constant/config.ts';
import { disconnect } from 'cluster';
import { EDIOT_EVENT, NOTE_EVENTS, ROOM_EVENTS, USER_EVENTS } from './constant/socketEvent.ts';
import { StreamServiceMsg } from './constant/messages.ts';
import { handleSignal } from './services/web-RTC.ts';
import { handleNoteEmit } from './services/note.ts';
import { handleUpdate } from './services/editor.ts';
import { defaultCode } from './utils/default.ts';


const app = express()
const server = createServer(app);
const io = new Server(server, { cors: corsOptions });
app.set("io", io)

app.use(express.json())
app.use(express.urlencoded())
app.use(express.static('public'))

const allowedOrigins = process.env.CORS_ORIGIN?.split(',').map(origin => origin.trim()) ?? ["http://localhost:5173"];


app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin || allowedOrigins.includes(origin)) {
                callback(null, true);
            } else {
                callback(new Error("Not allowed by CORS"));
            }

        },
        credentials: true,
    })
);
app.get('/user', (req: Request, res: Response) => {

    return res.status(200).json(
        new ApiResponce(200, { name: "hello" }, "User Detail send",)
    )
})

let userMap = new Map();
let roomData=new Map();

io.on("connection", (socket) => {

    console.log("User Connected to teh site ", socket.id)

    socket.on(ROOM_EVENTS.CREATE_ROOM, ({ name, roomId, creatorId }) => {
        let room = {
            roomId,
            creatorId,
            participant: new Map([
                [creatorId, {       //here creatir id regfer tp the pertici[ant id ]
                    participantId: creatorId,
                    socketId: socket.id,
                    name,
                    online: true
                }]
            ])
        }
        let roominfo={
            note:"",
            editor:{
                code:defaultCode,
                lang:"html"
            }
        }
     


        userMap.set(roomId, room)
        roomData.set(roomId,roominfo)
        socket.join(roomId);

        console.log(`${name} created room: ${roomId}`);
        socket.data.roomId = roomId;
        socket.data.participantId = creatorId;
        socket.data.name = name

        io.to(roomId).emit("room-info", {
            roomId,
            name,
            message: `${name} created the room`,
        });
    });
    //     let room = {
    //     roomId: "room_abc123",
    //     creatorId: "user_001",
    //     participant: new Map([
    //         ["user_001", {
    //             participantId: "user_001",
    //             socketId: "sock_7f8a9b2c",
    //             online: true
    //         }],
    //         ["user_002", {
    //             participantId: "user_002",
    //             socketId: "sock_3d4e5f6a",
    //             online: true
    //         }]
    //     ])                           // this is the refrece of the Map in teh backed 
    // };
    socket.on(ROOM_EVENTS.JOIN_ROOM, ({ name, roomId, participantId }) => {
        const room = userMap.get(roomId);
        if (room === undefined) {
            return socket.emit(ROOM_EVENTS.ROOM_EXIST, false);
        }
        let roomNotes=roomData.get(roomId).note
        let roomcodeinfo=roomData.get(roomId).editor
        const existing = room.participant.get(participantId);

        if (existing) {
            existing.socketId = socket.id;
            existing.name = name;
            existing.online = true;
        } else {
            room.participant.set(participantId, {
                participantId,
                socketId: socket.id,
                name,
                online: true
            });
        }

        socket.join(roomId);

        socket.data.roomId = roomId;
        socket.data.participantId = participantId;
        socket.data.name = name

        socket.emit(ROOM_EVENTS.ROOM_EXIST, true);
        socket.to(roomId).emit(USER_EVENTS.USER_JOINED, {
            userId: participantId,
            name
        })  // exclude the current user 
        socket.emit(NOTE_EVENTS.NEWJOINNOTE,roomNotes)
        socket.emit(EDIOT_EVENT.NEWJOINEECODE,roomcodeinfo)// this is the obj for now 

        // io.to(roomId).emit("room-info", {
        //     roomId,
        //     name,
        //     message: `${name} joined the room`,
        // });  //also inclue the current user that joint
    });


    socket.on(ROOM_EVENTS.ROOM_EXIST, ({ roomId }) => {
        let roomExits = io.sockets.adapter.rooms.has(roomId) || userMap.has(roomId)
        // console.log(roomExits,roomId)
        socket.emit(ROOM_EVENTS.ROOM_STATUS, {
            roomId,
            exist: roomExits
        })
    })
    socket.on(StreamServiceMsg.SIGNAL, (data) => {
        handleSignal(io, socket, userMap, data);
    });
    socket.on(StreamServiceMsg.MEDIA_STATE, ({ camera, mic }: { camera: boolean; mic: boolean }) => {
        const { roomId, participantId } = socket.data;
        if (!roomId || !participantId) return;

        socket.to(roomId).emit(StreamServiceMsg.MEDIA_STATE, {
            userId: participantId,
            camera,
            mic,
        });
    });
    socket.on(NOTE_EVENTS.SPELLSEND, ({ spell }) => {
        handleNoteEmit(spell, socket,roomData);
    })
    socket.on("msg", ({ message, roomId }) => {
        io.to(roomId).emit("msg-received", {
            message
        })
    })
    socket.on(EDIOT_EVENT.UPDATE, (data) => {
  
        handleUpdate(data[0], socket,roomData)
    })


    const disconnectTimers = new Map<string, NodeJS.Timeout>();
    socket.on("disconnect", () => {
        const { roomId, participantId } = socket.data;

        if (!roomId || !participantId) return;

        const room = userMap.get(roomId);
        if (!room) return;

        const participant = room.participant.get(participantId);

        if (!participant || participant.socketId !== socket.id) return;

        participant.online = false;

        io.to(roomId).emit(
            "ROOM_UPDATED",
            [...room.participant.values()]
        );
    });


})






app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    res.status(err.statusCode || 500).json({
        success: err.success || false,
        message: err.message || "Internal Server Error",
        errors: err.errors || []
    });
});



export default server