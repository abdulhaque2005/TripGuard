import { useState, useRef } from "react";

export default function useCamera() {
    const cameraRef = useRef(null);
    const [facing, setFacing] = useState("back");
    const [flash, setFlash] = useState("off");
    const [zoom, setZoom] = useState(0);
    const [photo, setPhoto] = useState(null);

    const [mode, setMode] = useState("picture");
    const [recording, setRecording] = useState(false);
    const [video, setVideo] = useState(null);

    const toggleFacing = () => {
        setFacing((prev) => (prev === "back" ? "front" : "back"));
    };

    const toggleFlash = () => {
        setFlash((prev) => (prev === "off" ? "on" : "off"));
    };

    const toggleMode = () => {
        setMode((prev) => (prev === "picture" ? "video" : "picture"));
        setPhoto(null);
        setVideo(null);
    };

    const takePhoto = async () => {
        if (!cameraRef.current) return null;
        const result = await cameraRef.current.takePictureAsync({
            quality: 0.8,
        });
        setPhoto(result.uri);
        return result.uri;
    };

    const startRecording = async () => {
        if (!cameraRef.current) return null;
        setRecording(true);
        try {
            // Limited to 10 seconds to keep video MB size extremely small and uploads instant during SOS.
            const result = await cameraRef.current.recordAsync({
                maxDuration: 10
            });
            setVideo(result.uri);
            return result.uri;
        } catch (error) {
            console.error(error);
        } finally {
            setRecording(false);
        }
    };

    const stopRecording = () => {
        if (!cameraRef.current) return;
        cameraRef.current.stopRecording();
        setRecording(false);
    };

    const retake = () => {
        setPhoto(null);
        setVideo(null);
    };

    return {
        cameraRef,
        facing,
        flash,
        zoom,
        photo,
        mode,
        recording,
        video,
        setZoom,
        toggleFacing,
        toggleFlash,
        toggleMode,
        takePhoto,
        startRecording,
        stopRecording,
        retake,
        setPhoto,
        setVideo,
    };
}
