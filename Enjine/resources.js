/**
	Represents a simple static sprite.
	Code by Rob Kleffner, 2011

	Sound effects are played through the Web Audio API (pre-decoded AudioBuffers)
	instead of HTMLAudioElement. Seeking + re-playing <audio> elements (currentTime = 0;
	play()) blocks the main thread for a noticeable moment, which showed up as a
	lag spike every time Mario jumped. Buffer sources start instantly and never seek.
	If Web Audio is unavailable (or a file can't be decoded, e.g. on file://), the
	old HTMLAudioElement path is used as a fallback.
*/

Enjine.AudioChannel = function() {
    this.Source = null;
    this.Audio = null;
};

Object.defineProperty(Enjine.AudioChannel.prototype, "paused", {
    get: function() {
        return this.Source === null && (this.Audio === null || this.Audio.paused);
    }
});

Enjine.AudioChannel.prototype.pause = function() {
    Enjine.Resources.StopChannel(this);
};

Enjine.Resources = {
    Images: {},
    Sounds: {},
    Context: null,

    Destroy: function() {
        delete this.Images;
        delete this.Sounds;
        return this;
    },

    //***********************/
    //Images
    AddImage: function(name, src) {
        var tempImage = new Image();
        this.Images[name] = tempImage;
        tempImage.src = src;
        return this;
    },

    AddImages: function(array) {
        for (var i = 0; i < array.length; i++) {
            var tempImage = new Image();
            this.Images[array[i].name] = tempImage;
            tempImage.src = array[i].src;
        }
        return this;
    },

    ClearImages: function() {
        delete this.Images;
        this.Images = new Object();
        return this;
    },

    RemoveImage: function(name) {
        delete this.Images[name];
        return this;
    },

    //***********************/
    //Sounds
    GetAudioContext: function() {
        if (this.Context) {
            return this.Context;
        }
        var Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) {
            return null;
        }
        try {
            this.Context = new Ctor({ latencyHint: "interactive" });
        } catch (err) {
            try {
                this.Context = new Ctor();
            } catch (err2) {
                this.Context = null;
            }
        }
        return this.Context;
    },

    AddSound: function(name, src, maxChannels) {
        var self = this, sound = [], i = 0, ctx = null;
        if (!maxChannels) {
            maxChannels = 3;
        }
        sound.index = 0;
        sound.Src = src;
        sound.Buffer = null;
        sound.UseFallback = false;
        for (i = 0; i < maxChannels; i++) {
            sound[i] = new Enjine.AudioChannel();
        }
        this.Sounds[name] = sound;

        ctx = this.GetAudioContext();
        if (ctx && window.fetch) {
            // Decode once, up front, during the loading screen.
            fetch(src).then(function(response) {
                if (!response.ok) {
                    throw new Error("HTTP " + response.status);
                }
                return response.arrayBuffer();
            }).then(function(data) {
                return new Promise(function(resolve, reject) {
                    ctx.decodeAudioData(data, resolve, reject);
                });
            }).then(function(buffer) {
                sound.Buffer = buffer;
            }).catch(function() {
                self.InitFallbackSound(sound);
            });
        } else {
            this.InitFallbackSound(sound);
        }
        return this;
    },

    InitFallbackSound: function(sound) {
        var i = 0, audio = null;
        sound.UseFallback = true;
        for (i = 0; i < sound.length; i++) {
            audio = new Audio();
            audio.preload = "auto";
            audio.src = sound.Src;
            sound[i].Audio = audio;
            try {
                audio.load();
            } catch (err) {}
        }
    },

    ClearSounds: function() {
        delete this.Sounds;
        this.Sounds = {};
        return this;
    },

    RemoveSound: function(name) {
        delete this.Sounds[name];
        return this;
    },

    Muted: false,
    AudioUnlocked: false,

    LoadMuteSetting: function() {
        try {
            this.Muted = localStorage.getItem("infiniteMarioMutedV1") === "1";
        } catch (err) {
            this.Muted = false;
        }
    },

    SetMuted: function(muted) {
        this.Muted = !!muted;
        try {
            localStorage.setItem("infiniteMarioMutedV1", this.Muted ? "1" : "0");
        } catch (err) {}
        if (this.Muted) {
            var self = this;
            Object.keys(this.Sounds).forEach(function(name) {
                self.PauseSound(name);
            });
        }
        return this.Muted;
    },

    UnlockAudio: function() {
        var ctx = this.GetAudioContext(), p = null;
        if (ctx && ctx.state !== "running") {
            try {
                p = ctx.resume();
                if (p && typeof p.catch === "function") {
                    p.catch(function() {});
                }
            } catch (err) {}
        }
        this.AudioUnlocked = true;
    },

    StopChannel: function(channel) {
        if (channel.Source) {
            channel.Source.onended = null;
            try {
                channel.Source.stop(0);
            } catch (err) {}
            try {
                channel.Source.disconnect();
            } catch (err) {}
            channel.Source = null;
        }
        if (channel.Audio && !channel.Audio.paused) {
            channel.Audio.pause();
        }
    },

    PlaySound: function(name, loop) {
        var sound = this.Sounds[name], channel = null, ctx = this.Context, source = null, audio = null;
        if (this.Muted || !sound || sound.length === 0) {
            return 0;
        }
        if (sound.index >= sound.length) {
            sound.index = 0;
        }
        channel = sound[sound.index];

        if (sound.Buffer && ctx) {
            // Restart this channel without seeking an HTMLAudioElement.
            this.StopChannel(channel);
            if (ctx.state !== "running") {
                try { ctx.resume(); } catch (err) {}
            }
            try {
                source = ctx.createBufferSource();
                source.buffer = sound.Buffer;
                source.loop = !!loop;
                source.connect(ctx.destination);
                source.onended = function() {
                    if (channel.Source === source) {
                        channel.Source = null;
                    }
                };
                source.start(0);
                channel.Source = source;
            } catch (err) {
                channel.Source = null;
            }
        } else if (sound.UseFallback && channel.Audio) {
            audio = channel.Audio;
            if (loop) {
                audio.addEventListener("ended", this.LoopCallback, false);
            }
            try {
                audio.currentTime = 0;
            } catch (err) {}
            try {
                var playPromise = audio.play();
                if (playPromise && typeof playPromise.catch === "function") {
                    playPromise.catch(function() {});
                }
            } catch (err) {}
        }
        // If the buffer is still loading/decoding, skip this playback rather than stall.

        sound.index++;
        return sound.index;
    },

    PauseChannel: function(name, index) {
        this.StopChannel(this.Sounds[name][index]);
        return this;
    },

    PauseSound: function(name) {
        for (var i = 0; i < this.Sounds[name].length; i++) {
            this.StopChannel(this.Sounds[name][i]);
        }
        return this;
    },

    ResetChannel: function(name, index) {
        var channel = this.Sounds[name][index];
        this.StopChannel(channel);
        if (channel.Audio) {
            try {
                channel.Audio.currentTime = 0;
            } catch (err) {}
        }
        this.StopLoop(name, index);
        return this;
    },

    ResetSound: function(name) {
        for (var i = 0; i < this.Sounds[name].length; i++) {
            this.ResetChannel(name, i);
        }
        return this;
    },

    StopLoop: function(name, index) {
        var channel = this.Sounds[name][index];
        if (channel.Source) {
            channel.Source.loop = false;
        }
        if (channel.Audio) {
            channel.Audio.removeEventListener("ended", this.LoopCallback, false);
        }
    },

    LoopCallback: function() {
        this.currentTime = -1;
        var p = this.play();
        if (p && typeof p.catch === "function") p.catch(function() {});
    }
};

// Resume the AudioContext on the first user interaction to satisfy autoplay policies.
(function() {
    if (typeof document === "undefined") {
        return;
    }
    var events = ["pointerdown", "touchend", "mousedown", "keydown", "click"];
    function unlock() {
        Enjine.Resources.UnlockAudio();
        var ctx = Enjine.Resources.Context;
        if (ctx && ctx.state === "running") {
            events.forEach(function(ev) {
                document.removeEventListener(ev, unlock, true);
            });
        }
    }
    events.forEach(function(ev) {
        document.addEventListener(ev, unlock, true);
    });
})();
