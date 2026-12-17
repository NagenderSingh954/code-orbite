import { EDIOT_EVENT } from "../constant/socketEvent";

function applyChanges(code, changes) {
//   const sortedChanges = [...changes].sort(
//     (a, b) => b.rangeOffset - a.rangeOffset
//   );

//   for (const change of sortedChanges) {
    const { rangeOffset, rangeLength, text } = changes;

    code =
      code.slice(0, rangeOffset) +
      text +
      code.slice(rangeOffset + rangeLength);
  

  return code;
}

export const handleUpdate=(data,socket,roomData)=>{
    let room=socket.data.roomId;
    if(!room) return;
    let roomcode=roomData.get(room).editor.code
   
    let newcode=applyChanges(roomcode,data)
    roomData.get(room).editor.code=newcode;

    socket.to(room).emit(EDIOT_EVENT.UPDATE,data)
}