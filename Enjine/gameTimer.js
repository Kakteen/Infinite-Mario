/**
 * RequestAnimationFrame game timer with a fixed 30 FPS simulation step.
 * Keeps game physics consistent while avoiding setInterval throttling on iOS.
 */
Enjine.GameTimer = function() {
    this.FramesPerSecond = 1000 / 30;
    this.LastTime = 0;
    this.IntervalFunc = null;
    this.UpdateObject = null;
    this.Accumulator = 0;
    this.Running = false;
    this.BoundTick = null;
};

Enjine.GameTimer.prototype = {
    Start: function() {
        if (this.Running) return;
        this.Running = true;
        this.LastTime = (window.performance && performance.now) ? performance.now() : Date.now();
        this.Accumulator = 0;
        var self = this;
        this.BoundTick = function(timestamp) { self.Tick(timestamp); };
        this.IntervalFunc = requestAnimationFrame(this.BoundTick);
    },

    Tick: function(timestamp) {
        if (!this.Running || this.UpdateObject == null) return;
        var now = (typeof timestamp === "number") ? timestamp :
            ((window.performance && performance.now) ? performance.now() : Date.now());
        var elapsed = Math.min(Math.max(0, now - this.LastTime), 100);
        this.LastTime = now;
        this.Accumulator += elapsed;

        var step = this.FramesPerSecond / 1000;
        var updates = 0;
        while (this.Accumulator >= this.FramesPerSecond && updates < 3) {
            this.UpdateObject.Update(step);
            this.Accumulator -= this.FramesPerSecond;
            updates++;
        }
        // Drop excess backlog after a slow frame instead of causing a catch-up spiral.
        if (updates === 3 && this.Accumulator >= this.FramesPerSecond) {
            this.Accumulator = 0;
        }
        this.IntervalFunc = requestAnimationFrame(this.BoundTick);
    },

    Stop: function() {
        this.Running = false;
        if (this.IntervalFunc !== null) cancelAnimationFrame(this.IntervalFunc);
        this.IntervalFunc = null;
        this.Accumulator = 0;
    }
};
