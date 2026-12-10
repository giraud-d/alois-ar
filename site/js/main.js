// Démarrage : bouton « Commencer » → caméra arrière en plein écran.

const video = document.getElementById('camera');
const accueil = document.getElementById('accueil');
const bouton = document.getElementById('commencer');
const message = document.getElementById('message');

async function demarrerCamera() {
  bouton.disabled = true;
  message.textContent = '';
  console.log('[camera] demande d\'accès');
  try {
    const flux = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    });
    video.srcObject = flux;
    await video.play();
    const piste = flux.getVideoTracks()[0];
    const { width, height } = piste.getSettings();
    console.log(`[camera] active : ${piste.label} ${width}x${height}`);
    accueil.hidden = true;
  } catch (err) {
    console.error(`[camera] échec : ${err.name} ${err.message}`);
    message.textContent = err.name === 'NotAllowedError'
      ? 'La caméra a été refusée. Autorise-la dans les réglages du site, puis réessaie.'
      : 'Impossible d\'ouvrir la caméra.';
    bouton.disabled = false;
  }
}

bouton.addEventListener('click', demarrerCamera);
console.log('[page] prête');
