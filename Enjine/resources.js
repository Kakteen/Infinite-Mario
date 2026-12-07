/**
	Represents a simple static sprite.
	Code by Rob Kleffner, 2011
*/

Enjine.Resources = {
    Images: {},
    Sounds: {},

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
    AddSound: function(name, src, maxChannels) {
        this.Sounds[name] = [];
        this.Sounds[name].index = 0;
        if (!maxChannels) {
        	maxChannels = 3;
        }
        for (var i = 0; i < maxChannels; i++) {
            var sound = new Audio();
            // Preload effects during the loading screen, avoiding first-use stalls.
            sound.preload = "auto";
            sound.src = src;
            this.Sounds[name][i] = sound;
            try {
                sound.load();
            } catch (err) {}
        }
        return this;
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
        if (this.AudioUnlocked) return;
        this.AudioUnlocked = true;
    },

    PlaySound: function(name, loop) {
        if (this.Muted || !this.Sounds[name] || this.Sounds[name].length === 0) {
            return 0;
        }
    	if (this.Sounds[name].index >= this.Sounds[name].length) {
    		this.Sounds[name].index = 0;	
    	}
        var channel = this.Sounds[name][this.Sounds[name].index];
    	if (loop) {
    		channel.addEventListener("ended", this.LoopCallback, false);
    	}
        try {
            channel.currentTime = 0;
        } catch (err) {}
        try {
            var playPromise = channel.play();
            if (playPromise && typeof playPromise.catch === "function") {
                playPromise.catch(function() {});
            }
        } catch (err) {}
    	this.Sounds[name].index++;
    	return this.Sounds[name].index;
    },
    
    PauseChannel: function(name, index) {
    	if (!this.Sounds[name][index].paused) {
    		this.Sounds[name][index].pause();
    	}
    	return this;
    },
    
    PauseSound: function(name) {
    	for (var i = 0; i < this.Sounds[name].length; i++) {
    		if (!this.Sounds[name][i].paused) {
    			this.Sounds[name][i].pause();
    		}
    	}
    	return this;
    },
    
    ResetChannel: function(name, index) {
    	this.Sounds[name][index].currentTime = 0;
    	this.StopLoop(name, index);
    	return this;
    },
    
    ResetSound: function(name) {
    	for (var i = 0; i < this.Sounds[name].length; i++) {
    		this.Sounds[name][i].currentTime = 0;
    		this.StopLoop(name, i);
    	}
    	return this;
    },
    
    StopLoop: function(name, index) {
    	this.Sounds[name][index].removeEventListener("ended", this.LoopCallback, false);	
    },
    
    LoopCallback: function() {
    	this.currentTime = -1;
    	var p = this.play();
        if (p && typeof p.catch === "function") p.catch(function() {});
    }
};