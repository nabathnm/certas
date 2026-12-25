#include <napi.h>
#include "EDSDK.h"
#include <iostream>
#include <filesystem>
#include <string>
#include <atomic>

#ifdef _WIN32
  #include <windows.h>
  #define SLEEP_MS(ms) Sleep(ms)
#else
  #include <unistd.h>
  #define SLEEP_MS(ms) usleep((ms) * 1000)
#endif

// ─── Globals ─────────────────────────────────────────────────────────────────
std::string       saveDirectory = "";
EdsCameraRef      camera        = NULL;
std::atomic<bool> transferDone(false);
std::atomic<bool> evfRunning(false);

EdsError EDSCALLBACK handleObjectEvent(EdsObjectEvent event, EdsBaseRef object, EdsVoid* context);

std::string decodeError(EdsError err) {
    switch (err) {
        case 0x00000081: return "EDS_ERR_DEVICE_BUSY";
        case 0x00008D01: return "EDS_ERR_TAKE_PICTURE_AF_NG (autofocus gagal)";
        case 0x00008D03: return "EDS_ERR_TAKE_PICTURE_MIRROR_UP_NG";
        case 0x00008D06: return "EDS_ERR_TAKE_PICTURE_NO_CARD_NG";
        case 0x00008D07: return "EDS_ERR_TAKE_PICTURE_CARD_NG";
        case 0x00008D08: return "EDS_ERR_TAKE_PICTURE_CARD_PROTECT_NG";
        case 0x00008D0A: return "EDS_ERR_TAKE_PICTURE_STROBO_CHARGE_NG";
        default: {
            char buf[32];
            snprintf(buf, sizeof(buf), "Error 0x%08X (%u)", (unsigned int)err, (unsigned int)err);
            return std::string(buf);
        }
    }
}

static EdsError lockUI()  { return EdsSendStatusCommand(camera, kEdsCameraStatusCommand_UILock, 0); }
static void    unlockUI() { EdsSendStatusCommand(camera, kEdsCameraStatusCommand_UIUnLock, 0); }

static bool tryRecoverCamera() {
    std::cout << "[Canon] Recover dari DEVICE_BUSY..." << std::endl;
    EdsSendCommand(camera, kEdsCameraCommand_PressShutterButton, kEdsCameraCommand_ShutterButton_OFF);
    SLEEP_MS(300);
    unlockUI();
    SLEEP_MS(500);
    EdsUInt32 val = 0;
    bool ok = (EdsGetPropertyData(camera, kEdsPropID_SaveTo, 0, sizeof(val), &val) == EDS_ERR_OK);
    std::cout << "[Canon] Recover " << (ok ? "berhasil" : "gagal") << std::endl;
    return ok;
}

// ─── Object-event handler ─────────────────────────────────────────────────────
EdsError EDSCALLBACK handleObjectEvent(EdsObjectEvent event, EdsBaseRef object, EdsVoid* context) {
    if (event == kEdsObjectEvent_DirItemRequestTransfer) {
        EdsDirectoryItemRef dirItem = (EdsDirectoryItemRef)object;
        std::filesystem::create_directories(saveDirectory);

        EdsDirectoryItemInfo info;
        if (EdsGetDirectoryItemInfo(dirItem, &info) != EDS_ERR_OK) { EdsRelease(dirItem); return EDS_ERR_OK; }

        std::string filePath = saveDirectory + info.szFileName;
        std::cout << "[Canon] Menyimpan: " << filePath << std::endl;

        EdsStreamRef stream = NULL;
        EdsError err = EdsCreateFileStream(filePath.c_str(),
            kEdsFileCreateDisposition_CreateAlways, kEdsAccess_ReadWrite, &stream);

        if (err == EDS_ERR_OK) {
            if (EdsDownload(dirItem, info.size, stream) == EDS_ERR_OK) {
                EdsDownloadComplete(dirItem);
                std::cout << "[Canon] Tersimpan: " << filePath << std::endl;
                transferDone.store(true);
            } else { EdsDownloadCancel(dirItem); }
        } else { EdsDownloadCancel(dirItem); }

        if (stream) EdsRelease(stream);
        if (dirItem) EdsRelease(dirItem);
    }
    return EDS_ERR_OK;
}

// ─── PumpMessages ─────────────────────────────────────────────────────────────
Napi::Value PumpMessages(const Napi::CallbackInfo& info) {
#ifdef _WIN32
    MSG msg;
    while (PeekMessage(&msg, NULL, 0, 0, PM_REMOVE)) { TranslateMessage(&msg); DispatchMessage(&msg); }
#endif
    return info.Env().Undefined();
}

Napi::Boolean IsTransferDone(const Napi::CallbackInfo& info) {
    bool done = transferDone.load();
    if (done) transferDone.store(false);
    return Napi::Boolean::New(info.Env(), done);
}

// ─── Live View ────────────────────────────────────────────────────────────────
Napi::String StartLiveView(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    if (!camera)              return Napi::String::New(env, "Camera Not Initialized");
    if (evfRunning.load())    return Napi::String::New(env, "Live View Already Running");

    EdsUInt32 device = 0;
    EdsGetPropertyData(camera, kEdsPropID_Evf_OutputDevice, 0, sizeof(device), &device);
    device |= kEdsEvfOutputDevice_PC;
    EdsError err = EdsSetPropertyData(camera, kEdsPropID_Evf_OutputDevice, 0, sizeof(device), &device);
    if (err != EDS_ERR_OK) return Napi::String::New(env, "EVF Start Failed: " + decodeError(err));

    evfRunning.store(true);
    std::cout << "[Canon] Live view dimulai." << std::endl;
    return Napi::String::New(env, "Live View Started");
}

Napi::String StopLiveView(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    if (!camera || !evfRunning.load()) return Napi::String::New(env, "Live View Not Running");

    EdsUInt32 device = 0;
    EdsGetPropertyData(camera, kEdsPropID_Evf_OutputDevice, 0, sizeof(device), &device);
    device &= ~kEdsEvfOutputDevice_PC;
    EdsSetPropertyData(camera, kEdsPropID_Evf_OutputDevice, 0, sizeof(device), &device);
    evfRunning.store(false);
    std::cout << "[Canon] Live view dihentikan." << std::endl;
    return Napi::String::New(env, "Live View Stopped");
}

// Ambil 1 frame JPEG dari EVF — dipanggil tiap ~100ms dari Express
Napi::Value GetLiveViewFrame(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    if (!camera || !evfRunning.load()) return env.Null();

    EdsStreamRef   evfStream = NULL;
    EdsEvfImageRef evfImage  = NULL;

    if (EdsCreateMemoryStream(0, &evfStream) != EDS_ERR_OK) return env.Null();
    if (EdsCreateEvfImageRef(evfStream, &evfImage) != EDS_ERR_OK) {
        EdsRelease(evfStream); return env.Null();
    }

    EdsError err = EdsDownloadEvfImage(camera, evfImage);
    if (err != EDS_ERR_OK) {
        EdsRelease(evfImage); EdsRelease(evfStream);
        return env.Null(); // EDS_ERR_OBJECT_NOTREADY = belum siap, bukan error fatal
    }

    EdsVoid*  ptr  = NULL;
    EdsUInt64 size = 0;
    EdsGetPointer(evfStream, &ptr);
    EdsGetLength(evfStream, &size);

    auto buffer = Napi::Buffer<uint8_t>::Copy(env, reinterpret_cast<uint8_t*>(ptr), (size_t)size);

    EdsRelease(evfImage);
    EdsRelease(evfStream);
    return buffer;
}

// ─── InitCamera ───────────────────────────────────────────────────────────────
Napi::String InitCamera(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    if (info.Length() > 0 && info[0].IsString()) {
        saveDirectory = info[0].As<Napi::String>().Utf8Value();
        if (!saveDirectory.empty() && saveDirectory.back() != '/' && saveDirectory.back() != '\\')
            saveDirectory += "/";
    }
    if (saveDirectory.empty()) saveDirectory = "./photos/";
    std::cout << "[Canon] Folder: " << saveDirectory << std::endl;

    if (camera) {
        evfRunning.store(false);
        unlockUI(); EdsCloseSession(camera); EdsRelease(camera); camera = NULL;
        EdsTerminateSDK(); SLEEP_MS(500);
    }
    transferDone.store(false);

    EdsError err = EdsInitializeSDK();
    if (err != EDS_ERR_OK) return Napi::String::New(env, "SDK Init Failed: " + decodeError(err));

    EdsCameraListRef list = NULL;
    EdsGetCameraList(&list);
    EdsUInt32 count = 0;
    EdsGetChildCount(list, &count);
    if (count == 0) { EdsRelease(list); EdsTerminateSDK(); return Napi::String::New(env, "No Camera Found"); }
    EdsGetChildAtIndex(list, 0, &camera);
    EdsRelease(list);

    err = EdsOpenSession(camera);
    if (err != EDS_ERR_OK) {
        EdsRelease(camera); camera = NULL; EdsTerminateSDK();
        return Napi::String::New(env, "Open Session Failed: " + decodeError(err));
    }

    EdsSetObjectEventHandler(camera, kEdsObjectEvent_All, handleObjectEvent, NULL);
    lockUI();

    EdsUInt32 saveTo = kEdsSaveTo_Host;
    err = EdsSetPropertyData(camera, kEdsPropID_SaveTo, 0, sizeof(saveTo), &saveTo);
    if (err != EDS_ERR_OK) { unlockUI(); return Napi::String::New(env, "SaveTo Failed: " + decodeError(err)); }

    EdsCapacity cap = {0x7FFFFFFF, 0x1000, 1};
    err = EdsSetCapacity(camera, cap);
    if (err != EDS_ERR_OK) { unlockUI(); return Napi::String::New(env, "SetCapacity Failed: " + decodeError(err)); }

    unlockUI();
    std::filesystem::create_directories(saveDirectory);
    return Napi::String::New(env, "Camera Ready");
}

// ─── RecoverCamera ────────────────────────────────────────────────────────────
Napi::String RecoverCamera(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    if (!camera) return Napi::String::New(env, "Camera Not Initialized");
    if (!tryRecoverCamera()) {
        EdsCloseSession(camera); EdsRelease(camera); camera = NULL; EdsTerminateSDK();
        return Napi::String::New(env, "Recover gagal. Panggil initCamera() lagi.");
    }
    EdsUInt32 s = kEdsSaveTo_Host;
    EdsSetPropertyData(camera, kEdsPropID_SaveTo, 0, sizeof(s), &s);
    EdsCapacity c = {0x7FFFFFFF, 0x1000, 1};
    EdsSetCapacity(camera, c);
    return Napi::String::New(env, "Camera Recovered");
}

// ─── CapturePhoto ─────────────────────────────────────────────────────────────
Napi::String CapturePhoto(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    if (!camera) return Napi::String::New(env, "Camera Not Initialized");

    transferDone.store(false);

    // Hentikan live view sementara saat capture
    bool wasEvf = evfRunning.load();
    if (wasEvf) {
        EdsUInt32 d = 0;
        EdsGetPropertyData(camera, kEdsPropID_Evf_OutputDevice, 0, sizeof(d), &d);
        d &= ~kEdsEvfOutputDevice_PC;
        EdsSetPropertyData(camera, kEdsPropID_Evf_OutputDevice, 0, sizeof(d), &d);
        evfRunning.store(false);
        SLEEP_MS(300);
    }

    EdsError err = lockUI();
    if (err != EDS_ERR_OK) {
        if (err == 0x00000081 && tryRecoverCamera()) {
            EdsUInt32 s = kEdsSaveTo_Host;
            EdsSetPropertyData(camera, kEdsPropID_SaveTo, 0, sizeof(s), &s);
            EdsCapacity c = {0x7FFFFFFF, 0x1000, 1};
            EdsSetCapacity(camera, c);
            err = lockUI();
        }
        if (err != EDS_ERR_OK) return Napi::String::New(env, "UILock Failed: " + decodeError(err));
    }

    err = EdsSendCommand(camera, kEdsCameraCommand_PressShutterButton, kEdsCameraCommand_ShutterButton_Halfway);
    if (err != EDS_ERR_OK) {
        EdsSendCommand(camera, kEdsCameraCommand_PressShutterButton, kEdsCameraCommand_ShutterButton_OFF);
        unlockUI();
        return Napi::String::New(env, "Halfway Failed: " + decodeError(err));
    }
    SLEEP_MS(800);

    err = EdsSendCommand(camera, kEdsCameraCommand_PressShutterButton, kEdsCameraCommand_ShutterButton_Completely);
    SLEEP_MS(200);
    EdsSendCommand(camera, kEdsCameraCommand_PressShutterButton, kEdsCameraCommand_ShutterButton_OFF);
    unlockUI();

    if (err != EDS_ERR_OK) {
        if (err == 0x00008D01 || err == 0x00000081) tryRecoverCamera();
        return Napi::String::New(env, "Capture Failed: " + decodeError(err));
    }

    return Napi::String::New(env, "Capture Triggered");
}

// ─── CloseCamera ─────────────────────────────────────────────────────────────
Napi::String CloseCamera(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    if (camera) {
        if (evfRunning.load()) {
            EdsUInt32 d = 0;
            EdsGetPropertyData(camera, kEdsPropID_Evf_OutputDevice, 0, sizeof(d), &d);
            d &= ~kEdsEvfOutputDevice_PC;
            EdsSetPropertyData(camera, kEdsPropID_Evf_OutputDevice, 0, sizeof(d), &d);
            evfRunning.store(false);
        }
        unlockUI(); EdsCloseSession(camera); EdsRelease(camera); camera = NULL;
    }
    EdsTerminateSDK();
    return Napi::String::New(env, "Camera Closed");
}

// ─── Module init ──────────────────────────────────────────────────────────────
Napi::Object Init(Napi::Env env, Napi::Object exports) {
    exports.Set("initCamera",       Napi::Function::New(env, InitCamera));
    exports.Set("capturePhoto",     Napi::Function::New(env, CapturePhoto));
    exports.Set("recoverCamera",    Napi::Function::New(env, RecoverCamera));
    exports.Set("closeCamera",      Napi::Function::New(env, CloseCamera));
    exports.Set("pumpMessages",     Napi::Function::New(env, PumpMessages));
    exports.Set("isTransferDone",   Napi::Function::New(env, IsTransferDone));
    exports.Set("startLiveView",    Napi::Function::New(env, StartLiveView));
    exports.Set("stopLiveView",     Napi::Function::New(env, StopLiveView));
    exports.Set("getLiveViewFrame", Napi::Function::New(env, GetLiveViewFrame));
    return exports;
}

NODE_API_MODULE(camera, Init)