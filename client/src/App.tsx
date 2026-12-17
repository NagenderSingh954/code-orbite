import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { HomePage } from './pages/HomePage.tsx';
import { RoomPage } from './pages/RoomPage.tsx';
import PeerProvider from './context/PeerProvider.tsx';
import socket from './utils/socket.ts';

function App() {
  return (
    <BrowserRouter>
    <PeerProvider socket={socket}>
      <Routes>
       
        <Route path="/" element={<HomePage />} />
        
        <Route path="/room/:roomId" element={<RoomPage />} />
        
     
        <Route path="/roo/:roomId" element={<RoomPage />} />

    
       <Route path="*" element={<Navigate to="/" replace />} />  {/*fall back  */}
      </Routes>
      </PeerProvider>
    </BrowserRouter>
  );
}

export default App;
