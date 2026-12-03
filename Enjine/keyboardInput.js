/**
 * Modern multi-source input manager supporting keyboard presets, custom rebinding,
 * multi-touch controls, and the HTML5 Gamepad API.
 */

Enjine.Keys = {
    A: 65,
    B: 66,
    C: 67,
    D: 68,
    E: 69,
    F: 70,
    G: 71,
    H: 72,
    I: 73,
    J: 74,
    K: 75,
    L: 76,
    M: 77,
    N: 78,
    O: 79,
    P: 80,
    Q: 81,
    R: 82,
    S: 83,
    T: 84,
    U: 85,
    V: 86,
    W: 87,
    X: 88,
    Y: 89,
    Z: 90,
    Left: 37,
    Up: 38,
    Right: 39,
    Down: 40,
    Enter: 13,
    Space: 32,
    Shift: 16,
    Escape: 27
};

Enjine.Actions = {
    Left: "Left",
    Right: "Right",
    Up: "Up",
    Down: "Down",
    Jump: "Jump",
    Action: "Action",
    Confirm: "Confirm",
    Pause: "Pause"
};

Enjine.InputPresets = {
    modern: {
        Left: ["ArrowLeft", "KeyA"],
        Right: ["ArrowRight", "KeyD"],
        Up: ["ArrowUp", "KeyW"],
        Down: ["ArrowDown", "KeyS"],
        Jump: ["Space", "KeyZ", "KeyK"],
        Action: ["ShiftLeft", "ShiftRight", "KeyX", "KeyJ"],
        Confirm: ["Enter", "Space", "KeyZ", "KeyX", "KeyK", "KeyJ"],
        Pause: ["Escape", "KeyP"]
    },
    classic: {
        Left: ["ArrowLeft"],
        Right: ["ArrowRight"],
        Up: ["ArrowUp"],
        Down: ["ArrowDown"],
        Jump: ["KeyS", "Space"],
        Action: ["KeyA", "ShiftLeft", "ShiftRight"],
        Confirm: ["KeyA", "KeyS", "Enter", "Space"],
        Pause: ["Escape", "KeyP"]
    }
};

Enjine.KeyboardInput = {
    Pressed: [],
    PressedCodes: {},
    TouchActions: {},
    GamepadActions: {},
    CurrentActions: {},
    PreviousActions: {},
    PendingConfirm: false,

    Preset: "modern",
    Bindings: {},
    UpToJump: true,
    MobilePadMode: "dpad",
    TouchMode: "auto",
    Haptics: true,

    StorageKey: "infiniteMarioControlsV1",
    OnPauseToggle: null,
    OnInputActivity: null,
    OnGamepadChange: null,
    OnSettingsChange: null,
    CaptureCallback: null,
    LastGamepadPause: false,
    GamepadConnected: false,
    GamepadName: "",
    PauseWatcherId: null,
    Initialized: false,

    Initialize: function() {
        if (this.Initialized) return;
        this.Initialized = true;
        this.LoadSettings();

        var self = this;
        window.addEventListener("keydown", function(event) { self.KeyDownEvent(event); }, false);
        window.addEventListener("keyup", function(event) { self.KeyUpEvent(event); }, false);
        window.addEventListener("blur", function() { self.ClearAll(); }, false);
        document.addEventListener("visibilitychange", function() {
            if (document.hidden) self.ClearAll();
        }, false);

        window.addEventListener("gamepadconnected", function(event) {
            self.GamepadConnected = true;
            self.GamepadName = (event.gamepad && event.gamepad.id) ? event.gamepad.id : "Controller";
            self.StartGamepadWatcher();
            if (self.OnGamepadChange) self.OnGamepadChange(true, self.GamepadName);
        }, false);

        window.addEventListener("gamepaddisconnected", function() {
            self.RefreshGamepadConnection();
        }, false);

        this.RefreshGamepadConnection();
    },

    ClonePreset: function(name) {
        var source = Enjine.InputPresets[name] || Enjine.InputPresets.modern;
        var copy = {};
        Object.keys(source).forEach(function(action) {
            copy[action] = source[action].slice();
        });
        return copy;
    },

    LoadSettings: function() {
        this.Preset = "modern";
        this.Bindings = this.ClonePreset("modern");
        this.UpToJump = true;
        this.MobilePadMode = "dpad";
        this.TouchMode = "auto";
        this.Haptics = true;

        try {
            var raw = localStorage.getItem(this.StorageKey);
            if (!raw) return;
            var saved = JSON.parse(raw);
            if (!saved || typeof saved !== "object") return;
            if (saved.preset === "modern" || saved.preset === "classic") {
                this.Preset = saved.preset;
                this.Bindings = this.ClonePreset(this.Preset);
            }
            if (saved.bindings && typeof saved.bindings === "object") {
                var self = this;
                Object.keys(Enjine.Actions).forEach(function(key) {
                    var action = Enjine.Actions[key];
                    if (Array.isArray(saved.bindings[action]) && saved.bindings[action].length > 0) {
                        self.Bindings[action] = saved.bindings[action].slice();
                    }
                });
            }
            if (typeof saved.upToJump === "boolean") this.UpToJump = saved.upToJump;
            if (saved.mobilePadMode === "dpad" || saved.mobilePadMode === "stick") this.MobilePadMode = saved.mobilePadMode;
            if (saved.touchMode === "auto" || saved.touchMode === "on" || saved.touchMode === "off") this.TouchMode = saved.touchMode;
            if (typeof saved.haptics === "boolean") this.Haptics = saved.haptics;
        } catch (err) {
            console.warn("Could not load control settings:", err);
        }
    },

    SaveSettings: function() {
        try {
            localStorage.setItem(this.StorageKey, JSON.stringify({
                preset: this.Preset,
                bindings: this.Bindings,
                upToJump: this.UpToJump,
                mobilePadMode: this.MobilePadMode,
                touchMode: this.TouchMode,
                haptics: this.Haptics
            }));
        } catch (err) {
            console.warn("Could not save control settings:", err);
        }
        if (this.OnSettingsChange) this.OnSettingsChange();
    },

    SetPreset: function(name) {
        if (name !== "modern" && name !== "classic") return;
        this.Preset = name;
        this.Bindings = this.ClonePreset(name);
        this.UpToJump = (name === "modern");
        this.SaveSettings();
    },

    ResetBindings: function() {
        this.Bindings = this.ClonePreset(this.Preset);
        this.UpToJump = (this.Preset === "modern");
        this.SaveSettings();
    },

    SetBinding: function(action, code) {
        if (!code || !this.Bindings[action]) return;
        var list = this.Bindings[action];
        // Put newly chosen key first and keep secondary defaults unless identical
        var next = [code];
        for (var i = 0; i < list.length; i++) {
            if (list[i] !== code && next.length < 3) {
                next.push(list[i]);
            }
        }
        this.Bindings[action] = next;
        this.SaveSettings();
    },

    CaptureNextKey: function(callback) {
        this.CaptureCallback = callback || null;
    },

    SetTouchAction: function(action, isDown) {
        this.TouchActions[action] = !!isDown;
        if (isDown && this.OnInputActivity) {
            this.OnInputActivity();
        }
    },

    TriggerConfirm: function() {
        this.PendingConfirm = true;
        if (this.OnInputActivity) {
            this.OnInputActivity();
        }
    },

    ClearAll: function() {
        this.Pressed = [];
        this.PressedCodes = {};
        this.TouchActions = {};
        this.GamepadActions = {};
        this.CurrentActions = {};
        this.PreviousActions = {};
        this.PendingConfirm = false;
    },

    GetEventCode: function(event) {
        if (event.code) return event.code;
        var kc = event.keyCode;
        if (kc === 37) return "ArrowLeft";
        if (kc === 38) return "ArrowUp";
        if (kc === 39) return "ArrowRight";
        if (kc === 40) return "ArrowDown";
        if (kc === 32) return "Space";
        if (kc === 13) return "Enter";
        if (kc === 16) return "ShiftLeft";
        if (kc === 27) return "Escape";
        if (kc >= 65 && kc <= 90) return "Key" + String.fromCharCode(kc);
        return "";
    },

    IsBoundCode: function(code) {
        var self = this;
        var actions = Object.keys(this.Bindings);
        for (var i = 0; i < actions.length; i++) {
            var list = self.Bindings[actions[i]];
            if (list && list.indexOf(code) !== -1) return true;
        }
        return false;
    },

    KeyDownEvent: function(event) {
        var code = this.GetEventCode(event);

        if (this.CaptureCallback) {
            event.preventDefault();
            if (code && code !== "Escape") {
                var cb = this.CaptureCallback;
                this.CaptureCallback = null;
                cb(code);
            } else if (code === "Escape") {
                var cancelCb = this.CaptureCallback;
                this.CaptureCallback = null;
                cancelCb(null);
            }
            return;
        }

        if (this.OnInputActivity) {
            this.OnInputActivity();
        }

        if (code) {
            this.PressedCodes[code] = true;
        }
        if (typeof event.keyCode === "number") {
            this.Pressed[event.keyCode] = true;
        }

        // Handle Pause edge immediately even when the game loop is stopped.
        if (!event.repeat && code && this.Bindings.Pause && this.Bindings.Pause.indexOf(code) !== -1) {
            event.preventDefault();
            if (this.OnPauseToggle) this.OnPauseToggle();
            return;
        }

        this.PreventScrolling(event, code);
    },

    KeyUpEvent: function(event) {
        var code = this.GetEventCode(event);
        if (code) {
            this.PressedCodes[code] = false;
        }
        if (typeof event.keyCode === "number") {
            this.Pressed[event.keyCode] = false;
        }
        this.PreventScrolling(event, code);
    },

    PreventScrolling: function(event, code) {
        var tag = event.target && event.target.tagName ? event.target.tagName.toUpperCase() : "";
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        if (code === "Space" || code === "ArrowLeft" || code === "ArrowUp" || code === "ArrowRight" || code === "ArrowDown" ||
            (event.keyCode >= 37 && event.keyCode <= 40) || event.keyCode === 32) {
            event.preventDefault();
        }
    },

    RefreshGamepadConnection: function() {
        var pads = navigator.getGamepads ? navigator.getGamepads() : [];
        var active = null;
        for (var i = 0; i < pads.length; i++) {
            if (pads[i] && pads[i].connected) {
                active = pads[i];
                break;
            }
        }
        var wasConnected = this.GamepadConnected;
        this.GamepadConnected = !!active;
        this.GamepadName = active ? active.id : "";
        if (this.GamepadConnected) {
            this.StartGamepadWatcher();
        } else {
            this.StopGamepadWatcher();
            this.GamepadActions = {};
        }
        if (wasConnected !== this.GamepadConnected && this.OnGamepadChange) {
            this.OnGamepadChange(this.GamepadConnected, this.GamepadName);
        }
    },

    StartGamepadWatcher: function() {
        if (this.PauseWatcherId !== null) return;
        var self = this;
        function watch() {
            if (!self.GamepadConnected) {
                self.PauseWatcherId = null;
                return;
            }
            self.PollGamepadPauseOnly();
            self.PauseWatcherId = requestAnimationFrame(watch);
        }
        this.PauseWatcherId = requestAnimationFrame(watch);
    },

    StopGamepadWatcher: function() {
        if (this.PauseWatcherId !== null) {
            cancelAnimationFrame(this.PauseWatcherId);
            this.PauseWatcherId = null;
        }
    },

    PollGamepadPauseOnly: function() {
        if (!navigator.getGamepads) return;
        var pads = navigator.getGamepads();
        var pad = null;
        for (var i = 0; i < pads.length; i++) {
            if (pads[i] && pads[i].connected) {
                pad = pads[i];
                break;
            }
        }
        if (!pad) return;
        var startPressed = !!(pad.buttons[9] && pad.buttons[9].pressed);
        if (startPressed && !this.LastGamepadPause) {
            if (this.OnPauseToggle) this.OnPauseToggle();
        }
        this.LastGamepadPause = startPressed;
    },

    PollGamepad: function() {
        this.GamepadActions = {};
        if (!navigator.getGamepads) return;
        var pads = navigator.getGamepads();
        var pad = null;
        for (var i = 0; i < pads.length; i++) {
            if (pads[i] && pads[i].connected) {
                pad = pads[i];
                break;
            }
        }
        if (!pad) {
            if (this.GamepadConnected) {
                this.GamepadConnected = false;
                this.GamepadName = "";
                if (this.OnGamepadChange) this.OnGamepadChange(false, "");
            }
            return;
        }

        if (!this.GamepadConnected) {
            this.GamepadConnected = true;
            this.GamepadName = pad.id || "Controller";
            if (this.OnGamepadChange) this.OnGamepadChange(true, this.GamepadName);
        }

        var deadzone = 0.35;
        var axX = pad.axes && pad.axes.length > 0 ? pad.axes[0] : 0;
        var axY = pad.axes && pad.axes.length > 1 ? pad.axes[1] : 0;
        var btn = function(idx) {
            return !!(pad.buttons && pad.buttons[idx] && (pad.buttons[idx].pressed || pad.buttons[idx].value > 0.5));
        };

        this.GamepadActions.Left = btn(14) || axX < -deadzone;
        this.GamepadActions.Right = btn(15) || axX > deadzone;
        this.GamepadActions.Up = btn(12) || axY < -deadzone;
        this.GamepadActions.Down = btn(13) || axY > deadzone;
        this.GamepadActions.Jump = btn(0) || btn(3); // Bottom / Top face button
        this.GamepadActions.Action = btn(2) || btn(1) || btn(5) || btn(7); // Left / Right / Shoulder
        this.GamepadActions.Confirm = btn(0) || btn(2) || btn(9);
        this.GamepadActions.Pause = btn(9);
    },

    IsKeyboardActionDown: function(action) {
        var list = this.Bindings[action];
        if (!list) return false;
        for (var i = 0; i < list.length; i++) {
            if (this.PressedCodes[list[i]]) return true;
        }
        return false;
    },

    Update: function() {
        this.PollGamepad();

        var prev = {};
        var self = this;
        Object.keys(Enjine.Actions).forEach(function(k) {
            var action = Enjine.Actions[k];
            prev[action] = !!self.CurrentActions[action];
        });
        this.PreviousActions = prev;

        var next = {};
        Object.keys(Enjine.Actions).forEach(function(k) {
            var action = Enjine.Actions[k];
            next[action] = !!(
                self.IsKeyboardActionDown(action) ||
                self.TouchActions[action] ||
                self.GamepadActions[action]
            );
        });

        if (this.PendingConfirm) {
            next.Confirm = true;
            this.PendingConfirm = false;
        }

        this.CurrentActions = next;
    },

    IsActionDown: function(action) {
        return !!this.CurrentActions[action];
    },

    IsActionJustPressed: function(action) {
        return !!this.CurrentActions[action] && !this.PreviousActions[action];
    },

    IsActionJustReleased: function(action) {
        return !this.CurrentActions[action] && !!this.PreviousActions[action];
    },

    // Backward-compatible wrapper so legacy code calling IsKeyDown still works.
    IsKeyDown: function(key) {
        if (key === Enjine.Keys.Left) return this.IsActionDown(Enjine.Actions.Left);
        if (key === Enjine.Keys.Right) return this.IsActionDown(Enjine.Actions.Right);
        if (key === Enjine.Keys.Up) return this.IsActionDown(Enjine.Actions.Up);
        if (key === Enjine.Keys.Down) return this.IsActionDown(Enjine.Actions.Down);
        if (key === Enjine.Keys.S) return this.IsActionDown(Enjine.Actions.Jump);
        if (key === Enjine.Keys.A) return this.IsActionDown(Enjine.Actions.Action);
        if (this.Pressed[key] != null) return !!this.Pressed[key];
        return false;
    },

    FormatKeyCode: function(code) {
        if (!code) return "-";
        if (code.indexOf("Key") === 0) return code.slice(3);
        if (code.indexOf("Digit") === 0) return code.slice(5);
        var map = {
            ArrowLeft: "←",
            ArrowRight: "→",
            ArrowUp: "↑",
            ArrowDown: "↓",
            Space: "SPACE",
            ShiftLeft: "L-SHIFT",
            ShiftRight: "R-SHIFT",
            ControlLeft: "CTRL",
            ControlRight: "R-CTRL",
            Enter: "ENTER",
            Escape: "ESC"
        };
        return map[code] || code.toUpperCase();
    }
};
