/**
 * Safe wrapper for YouTube Playables SDK (ytgame).
 * Works seamlessly both inside YouTube Playables and standalone (GitHub Pages / local).
 */
(function (global) {
  const hasSDK = () => typeof global.ytgame !== "undefined" && global.ytgame !== null;

  const YTWrapper = {
    inPlayables: false,
    _firstFrameSent: false,
    _gameReadySent: false,

    init({ onAudioChange, onPause, onResume } = {}) {
      this.inPlayables = hasSDK() && Boolean(global.ytgame.IN_PLAYABLES_ENV);

      if (hasSDK()) {
        try {
          if (global.ytgame.system) {
            if (this.inPlayables) {
              if (typeof global.ytgame.system.isAudioEnabled === "function" && onAudioChange) {
                onAudioChange(Boolean(global.ytgame.system.isAudioEnabled()));
              }
              if (typeof global.ytgame.system.onAudioEnabledChange === "function" && onAudioChange) {
                global.ytgame.system.onAudioEnabledChange((isEnabled) => {
                  onAudioChange(Boolean(isEnabled));
                });
              }
            }
            if (typeof global.ytgame.system.onPause === "function" && onPause) {
              global.ytgame.system.onPause(() => onPause());
            }
            if (typeof global.ytgame.system.onResume === "function" && onResume) {
              global.ytgame.system.onResume(() => onResume());
            }
          }
        } catch (err) {
          console.warn("[YTWrapper] init warning:", err);
        }
      }
    },

    firstFrameReady() {
      if (this._firstFrameSent) return;
      this._firstFrameSent = true;
      if (hasSDK() && global.ytgame.game && typeof global.ytgame.game.firstFrameReady === "function") {
        try {
          global.ytgame.game.firstFrameReady();
        } catch (err) {
          console.warn("[YTWrapper] firstFrameReady warning:", err);
        }
      }
    },

    gameReady() {
      if (this._gameReadySent) return;
      this._gameReadySent = true;
      if (hasSDK() && global.ytgame.game && typeof global.ytgame.game.gameReady === "function") {
        try {
          global.ytgame.game.gameReady();
        } catch (err) {
          console.warn("[YTWrapper] gameReady warning:", err);
        }
      }
    },

    sendScore(score) {
      if (hasSDK() && global.ytgame.engagement && typeof global.ytgame.engagement.sendScore === "function") {
        try {
          global.ytgame.engagement.sendScore({ value: Math.max(0, Math.floor(score)) });
        } catch (err) {
          console.warn("[YTWrapper] sendScore warning:", err);
        }
      }
    },

    saveProgress(key, dataObj) {
      const json = JSON.stringify(dataObj);
      try {
        localStorage.setItem(key, json);
      } catch (_) {}
      if (hasSDK() && global.ytgame.game && typeof global.ytgame.game.saveData === "function") {
        try {
          global.ytgame.game.saveData(json);
        } catch (_) {}
      }
    },

    async loadProgress(key) {
      if (hasSDK() && global.ytgame.game && typeof global.ytgame.game.loadData === "function") {
        try {
          const data = await global.ytgame.game.loadData();
          if (data) return JSON.parse(data);
        } catch (_) {}
      }
      try {
        const local = localStorage.getItem(key);
        if (local) return JSON.parse(local);
      } catch (_) {}
      return null;
    }
  };

  global.YTWrapper = YTWrapper;
})(window);
