(function (root) {
  "use strict";

  class TimiEngine {
    constructor({ phases = null, clock = Date.now } = {}) {
      if (typeof clock !== "function") throw new TypeError("A clock function is required.");
      if (phases !== null && (!Array.isArray(phases) || phases.length === 0)) {
        throw new RangeError("Use null for a stopwatch or provide at least one phase.");
      }

      this._clock = clock;
      this._lastTick = -Infinity;
      this._ends = [];
      let total = 0;
      this._phases = phases === null ? null : phases.map(phase => {
        if (!phase || !Number.isSafeInteger(phase.duration) || phase.duration <= 0) {
          throw new RangeError("Each phase needs a positive integer duration in milliseconds.");
        }
        total += phase.duration;
        if (!Number.isSafeInteger(total)) throw new RangeError("Total timer duration is too large.");
        this._ends.push(total);
        return Object.freeze({ ...phase });
      });
      this._total = phases === null ? null : total;
      this.reset();
    }

    _now() {
      const value = this._clock();
      if (!Number.isFinite(value)) throw new RangeError("Clock returned an invalid time.");
      // Do not report less elapsed time if the wall clock moves backwards.
      this._lastTick = Math.max(this._lastTick, value);
      return this._lastTick;
    }

    start() {
      const current = this.snapshot();
      if (current.state === "idle" || current.state === "paused") {
        this._startedAt = this._now();
        this._state = "running";
        return this.snapshot();
      }
      return current;
    }

    pause() {
      const current = this.snapshot();
      if (current.state === "running") {
        this._elapsed = current.elapsed;
        this._startedAt = null;
        this._state = "paused";
        return { ...current, state: "paused" };
      }
      return current;
    }

    reset() {
      this._state = "idle";
      this._elapsed = 0;
      this._startedAt = null;
      this._lastTick = -Infinity;
      return this.snapshot();
    }

    snapshot() {
      let elapsed = this._elapsed;
      if (this._state === "running") elapsed += this._now() - this._startedAt;

      if (this._total !== null && elapsed >= this._total) {
        elapsed = this._elapsed = this._total;
        this._state = "done";
        this._startedAt = null;
      }

      let phaseIndex = -1;
      let phase = null;
      let remaining = null;
      if (this._phases) {
        // First phase whose end is strictly after elapsed; a finished timer keeps
        // the last phase. Binary search also handles skipped/background phases.
        let low = 0;
        let high = this._ends.length - 1;
        while (low < high) {
          const mid = Math.floor((low + high) / 2);
          if (elapsed < this._ends[mid]) high = mid;
          else low = mid + 1;
        }
        phaseIndex = low;
        phase = this._phases[low];
        remaining = this._ends[low] - elapsed;
      }

      return { state: this._state, elapsed, remaining, phaseIndex, phase, total: this._total };
    }
  }

  if (typeof module === "object" && module.exports) module.exports = TimiEngine;
  else root.TimiEngine = TimiEngine;
})(typeof window !== "undefined" ? window : globalThis);
