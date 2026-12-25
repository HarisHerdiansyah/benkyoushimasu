const missingAudioPaths = new Set<string>();
let activeAudioElement: HTMLAudioElement | null = null;

export function isJapaneseAudioSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function getKanaAudioText(char: string, fallback?: string): string {
  if (char === "っ") return "きって";
  if (char === "ッ") return "チケット";
  if (char === "ー") return "コーヒー";
  return fallback ?? char;
}

export function playJapaneseSpeech(text: string): Promise<boolean> {
  if (!isJapaneseAudioSupported() || !text.trim()) {
    return Promise.resolve(false);
  }

  return new Promise((resolve) => {
    try {
      const synth = window.speechSynthesis;
      synth.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "ja-JP";
      utterance.rate = 0.85;

      const voices = synth.getVoices();
      const japaneseVoice = voices.find((voice) =>
        voice.lang.toLowerCase().startsWith("ja"),
      );
      if (japaneseVoice) {
        utterance.voice = japaneseVoice;
      }

      utterance.onend = () => resolve(true);
      utterance.onerror = () => resolve(false);

      synth.speak(utterance);
      // Fallback resolve in case browser never fires onend
      window.setTimeout(() => resolve(true), 1800);
    } catch {
      resolve(false);
    }
  });
}

function stopActiveAudioElement() {
  if (!activeAudioElement) return;
  try {
    activeAudioElement.pause();
    activeAudioElement.currentTime = 0;
  } catch {
    // Ignore playback cleanup errors
  }
  activeAudioElement = null;
}

export async function playJapaneseAudio(
  text: string,
  audioPath?: string,
): Promise<boolean> {
  if (typeof window === "undefined") {
    return false;
  }

  stopActiveAudioElement();
  if ("speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancel errors
    }
  }

  const trimmedPath = audioPath?.trim();
  if (
    trimmedPath &&
    !missingAudioPaths.has(trimmedPath) &&
    typeof Audio !== "undefined"
  ) {
    const played = await new Promise<boolean>((resolve) => {
      try {
        const audio = new Audio(trimmedPath);
        activeAudioElement = audio;

        let settled = false;
        const finish = (ok: boolean) => {
          if (settled) return;
          settled = true;
          if (activeAudioElement === audio) {
            activeAudioElement = null;
          }
          resolve(ok);
        };

        audio.onended = () => finish(true);
        audio.onerror = () => {
          missingAudioPaths.add(trimmedPath);
          finish(false);
        };

        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => {
            missingAudioPaths.add(trimmedPath);
            finish(false);
          });
        }
      } catch {
        missingAudioPaths.add(trimmedPath);
        resolve(false);
      }
    });

    if (played) {
      return true;
    }
  }

  return playJapaneseSpeech(text);
}
