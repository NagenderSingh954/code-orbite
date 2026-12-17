import { useContext } from "react";
import {PeerContext} from '../context/PeerProvider'

export const usePeer = () => {
    const context = useContext(PeerContext);

    if (!context) {
        throw new Error("usePeer must be used inside PeerProvider");
    }

    return context;
};