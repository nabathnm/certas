const path = require("path");

// 1. Load addon
const camera = require(
  path.join(__dirname, "../native-addon/build/Release/camera.node")
);

// 2. Init kamera
const initResult = camera.initCamera();
console.log("[init]", initResult);

if (initResult !== "Camera Ready") {
  console.log("[recover]", camera.recoverCamera());
  camera.closeCamera();

  const retryResult = camera.initCamera();
  console.log("[init retry]", retryResult);

  if (retryResult !== "Camera Ready") {
    console.error("Kamera tidak bisa diinisialisasi. Restart kamera secara fisik.");
    process.exit(1);
  }
}

// 3. Jalankan Canon SDK message pump
//    Wajib di Windows agar event callback (transfer foto) bisa berjalan.
//    Interval 50ms sudah cukup responsif tanpa membebani CPU.
const pumpInterval = setInterval(() => {
  camera.pumpMessages();
}, 50);

// 4. Capture setelah kamera siap
let transferDone = false;

setTimeout(() => {
  const captureResult = camera.capturePhoto();
  console.log("[capture]", captureResult);

  if (captureResult !== "Capture Triggered") {
    console.warn("[capture gagal] Mencoba recover...");
    const recoverResult = camera.recoverCamera();
    console.log("[recover]", recoverResult);

    if (recoverResult === "Camera Recovered") {
      setTimeout(() => {
        const retryCapture = camera.capturePhoto();
        console.log("[capture retry]", retryCapture);
      }, 1500);
    } else {
      console.error("Recover gagal. Restart kamera secara fisik.");
      clearInterval(pumpInterval);
      camera.closeCamera();
    }
    return;
  }

  // 5. Tunggu transfer selesai — polling tiap 500ms sampai maksimal 30 detik
  //    camera.isTransferDone() akan return true setelah handleObjectEvent selesai
  let waited = 0;
  const maxWait = 30000; // 30 detik (cukup untuk RAW besar)
  const checkInterval = setInterval(() => {
    waited += 500;

    if (camera.isTransferDone()) {
      clearInterval(checkInterval);
      clearInterval(pumpInterval);
      console.log("[transfer] Foto berhasil disimpan ke folder lokal.");
      camera.closeCamera();
      console.log("[close] Sesi kamera ditutup.");
    } else if (waited >= maxWait) {
      clearInterval(checkInterval);
      clearInterval(pumpInterval);
      console.error("[transfer] Timeout — foto tidak diterima dalam 30 detik.");
      camera.closeCamera();
    } else {
      console.log(`[transfer] Menunggu foto... (${waited / 1000}s)`);
    }
  }, 500);

}, 2000);