// Version 8d79dac72dfb3074e81f03a2f12ca9bf120c38e04bfc27ab73fc27420fa87c25; phase: isolated configurable target policies; per-target identity rebaseline; fresh dispatch revalidation; configurable quota with explicit unlimited continuous mode; action-trial build; runtime acceptance pending.
(function(){'use strict';
let __binding;
const __factories=Object.create(null),__cache=Object.create(null);
function __require(id){
 if(__cache[id])return __cache[id].exports;
 if(!Object.prototype.hasOwnProperty.call(__factories,id))throw Error('unknown_module');
 const m={exports:{}};__cache[id]=m;
 const require=rel=>{const p=id.split('/').slice(0,-1);for(const s of rel.split('/')){
  if(s==='..')p.pop();else if(s!=='.')p.push(s);}return __require(p.join('/'));};
 __factories[id](m,m.exports,require);return m.exports;
}
const __codeId="8d79dac72dfb3074e81f03a2f12ca9bf120c38e04bfc27ab73fc27420fa87c25";
const __capabilities=Object.freeze({"actionsQualified": true});
__factories["src/core/target-scope"]=function(module,exports,require){
'use strict';
// Installed scopes are data. The builder does not rewrite business source.
let installed=null;
function validate(s){
 if(!s||Object.keys(s).sort().join()!=='deviceName,host,port'||typeof s.host!=='string'||s.host.length>253||
   !s.host.includes('.')||!s.host.split('.').every(x=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x))||
   !Number.isSafeInteger(s.port)||s.port<1||s.port>65535||typeof s.deviceName!=='string'||
   !s.deviceName.length||s.deviceName.length>64)throw Error('invalid_target_scope');
 return Object.freeze({...s});
}
function configure(s){installed=validate(s);}
function defaults(){return installed??require('./local-target');}
module.exports={validate,configure,defaults};

};
__factories["src/core/detector"]=function(module,exports,require){
/* Pure, bounded, causal observer. No I/O and no connection-control capability. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VidHubDetector = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const DEFAULTS = Object.freeze({
    ...require('./target-scope').defaults(),
    activity_window_s: 0.4, activity_bytes: 16384, quiet_confirmation_s: 0.6,
    speed_window_s: 1, minimum_evidence_s: 0.4, low_confirmation_s: 0.4,
    slow_Bps: 2000000, maximum_gap_s: 0.5, maximum_read_ms: 250,
    resume_bytes: 65536, recovery_window_s: 0.4, recovery_hold_s: 0.4,
    history_s: 3, max_snapshots: 64, max_target_ids: 8,
    quarantine_unreliable_intervals: true
  });
  const finite = n => typeof n === 'number' && Number.isFinite(n);
  const integer = n => Number.isSafeInteger(n) && n >= 0;
  function before(rows, key, cutoff) {
    let i = rows.length - 1;
    while (i > 0 && rows[i][key] > cutoff) i--;
    return i;
  }
  function anchorPosition(rows, index) {
    let i = 0;
    while (i < rows.length - 1 && rows[i].index < index) i++;
    return i;
  }
  class Detector {
    constructor(options, scope=null) {
      const target=scope===null?DEFAULTS:require('./target-scope').validate(scope);
      this.p = Object.assign({}, DEFAULTS, {host:target.host,port:target.port,deviceName:target.deviceName}, options || {});
      if (Object.keys(this.p).some(k => !(k in DEFAULTS)) ||
          typeof this.p.quarantine_unreliable_intervals !== 'boolean') throw new Error('invalid_parameter');
      for (const k of ['host','port','deviceName'])
        if (this.p[k] !== target[k]) throw new Error('target_scope_is_fixed');
      Object.keys(DEFAULTS).forEach(k => {
        if (typeof DEFAULTS[k] === 'number' && (!finite(this.p[k]) || this.p[k] <= 0))
          throw new Error('invalid_parameter');
      });
      for (const k of ['port', 'max_snapshots', 'max_target_ids'])
        if (!integer(this.p[k])) throw new Error('invalid_integer_parameter');
      if (this.p.history_s < Math.max(this.p.speed_window_s, this.p.activity_window_s,
          this.p.recovery_window_s) + this.p.maximum_gap_s || this.p.max_snapshots < 3)
        throw new Error('history_too_short');
      this.s = {
        index: -1, origin: null, lastTime: null, total: 0, rows: [], previous: [],
        state: 'WAIT', phaseAnchor: null, boundaryAnchor: null, quietSince: null,
        lowSince: null, emitted: false, recoveryUsed: false, holdUntil: null,
        protected: false, protectionAt: null, resumedBytes: 0, positiveReads: 0
      };
    }
    clearEpisode() {
      Object.assign(this.s, {lowSince: null, emitted: false, recoveryUsed: false, holdUntil: null});
    }
    protect() {
      Object.assign(this.s, {protected: true, protectionAt: this.s.index,
        resumedBytes: 0, positiveReads: 0});
      this.clearEpisode();
    }
    discardEvidence() {
      // Protection is deliberately independent of the rolling measurement history.
      Object.assign(this.s, {rows: [], previous: [], lastTime: null, state: 'UNCERTAIN',
        phaseAnchor: null, boundaryAnchor: null, quietSince: null});
      this.clearEpisode();
    }
    select(frame) {
      if (!frame || !finite(frame.time_s) || !finite(frame.read_ms) || frame.read_ms < 0 ||
          !Array.isArray(frame.targets)) throw new Error('invalid_sample');
      const selected = [], seen = new Set();
      for (const row of frame.targets) {
        if (!row || typeof row !== 'object') throw new Error('invalid_row');
        if (row.host !== this.p.host || row.port !== this.p.port || row.local !== true ||
            row.deviceName !== this.p.deviceName || row.completed || row.failed) continue;
        if (!integer(row.id) || !integer(row.inBytes) || seen.has(row.id))
          throw new Error('invalid_target_counter_or_id');
        if (typeof row.completed !== 'boolean' || typeof row.failed !== 'boolean')
          throw new Error('invalid_target_status');
        seen.add(row.id);
        selected.push([row.id, row.inBytes]);
        if (selected.length > this.p.max_target_ids) throw new Error('target_capacity');
      }
      return selected;
    }
    ingest(frame, protectionMarker) {
      const s = this.s, p = this.p;
      let current;
      try { current = this.select(frame); }
      catch (e) {
        this.discardEvidence();
        return {state: 'UNCERTAIN', candidate: false, protected: s.protected,
          decision_reason: e.message, reliable_read: false, needs_baseline: true};
      }
      const now = frame.time_s;
      if (s.lastTime !== null && now <= s.lastTime) {
        this.discardEvidence();
        return {state: 'UNCERTAIN', candidate: false, protected: s.protected,
          decision_reason: 'non_increasing_clock', reliable_read: false, needs_baseline: true};
      }
      if (s.origin === null) s.origin = now;
      const rel = now - s.origin, oldTime = s.lastTime;
      const oldRel = oldTime === null ? rel : oldTime - s.origin;
      const previous = new Map(s.previous), present = new Map(current);
      let changes = current.filter(r => previous.has(r[0])).map(r => [r[0], r[1] - previous.get(r[0])]);
      const invalidCounter = changes.some(r => r[1] < 0);
      const reliable = !invalidCounter && (oldTime === null || now - oldTime <= p.maximum_gap_s)
        && frame.read_ms <= p.maximum_read_ms;
      const newOrGrowing = current.some(r => !previous.has(r[0]) || r[1] > previous.get(r[0]));
      // Invalid intervals never enter a later speed window or release protection.
      if (!reliable && p.quarantine_unreliable_intervals) { this.discardEvidence(); changes = []; }
      else changes = changes.map(r => [r[0], Math.max(0, r[1])]);
      const amount = changes.reduce((sum, r) => sum + r[1], 0);
      if (!integer(s.total + amount)) {
        this.discardEvidence();
        return {state: 'UNCERTAIN', candidate: false, protected: s.protected,
          decision_reason: 'counter_precision_limit', reliable_read: false, needs_baseline: true};
      }
      s.total += amount; s.index++; s.lastTime = now; s.previous = current;
      const row = {index: s.index, time: now, rel, total: s.total, amount, changes};
      s.rows.push(row);
      let trim = before(s.rows, 'time', now - p.history_s);
      if (trim > 0) s.rows.splice(0, trim);
      if (s.rows.length > p.max_snapshots) {
        this.discardEvidence();
        s.rows = [Object.assign({}, row, {amount: 0, changes: []})];
        s.lastTime = now; s.previous = current;
        return {state: 'UNCERTAIN', candidate: false, protected: s.protected,
          decision_reason: 'history_capacity', reliable_read: false, needs_baseline: true};
      }
      const rows = s.rows;
      if (protectionMarker) { this.protect(); s.state = 'WAIT'; s.phaseAnchor = null; }
      else if (s.protected && (reliable || !p.quarantine_unreliable_intervals)) {
        s.resumedBytes = Math.min(p.resume_bytes, s.resumedBytes + amount);
        if (amount > 0) s.positiveReads = Math.min(2, s.positiveReads + 1);
      }
      let a = before(rows, 'time', now - p.activity_window_s);
      if (s.protected) a = Math.max(a, anchorPosition(rows, s.protectionAt));
      const recentBytes = s.total - rows[a].total;
      let active = recentBytes >= p.activity_bytes;
      if (s.protected) {
        if ((reliable || !p.quarantine_unreliable_intervals) && active && s.resumedBytes >= p.resume_bytes && s.positiveReads >= 2)
          s.protected = false;
        else active = false;
      }
      const previousState = s.state;
      if (!reliable) {
        s.state = 'UNCERTAIN'; s.phaseAnchor = null; s.quietSince = null;
      } else if (active) {
        if (s.state === 'WAIT' || s.state === 'UNCERTAIN' || s.phaseAnchor === null) {
          let first = a + 1;
          while (first < rows.length - 1 && rows[first].amount <= 0) first++;
          s.phaseAnchor = rows[Math.max(a, first - 1)].index;
        }
        s.state = 'DOWNLOAD'; s.quietSince = null;
      } else {
        if (s.quietSince === null) s.quietSince = now;
        s.state = s.protected || now - s.quietSince >= p.quiet_confirmation_s ? 'WAIT' : 'SETTLING';
        if (s.state === 'WAIT') s.phaseAnchor = null;
      }
      let rate = null, mainId = null, shortRate = null, shortSpan = null;
      this.lastUniqueMain = false;
      this.lastConnRates = null;
      if (s.state === 'DOWNLOAD') {
        const j = Math.max(anchorPosition(rows, s.phaseAnchor), before(rows, 'time', now - p.speed_window_s));
        const growth = new Map();
        for (let k = j + 1; k < rows.length; k++)
          for (const [id, delta] of rows[k].changes)
            if (present.has(id)) growth.set(id, (growth.get(id) || 0) + delta);
        let largest = 0, secondLargest = 0;
        for (const [id, value] of growth) {
          if (value > largest) { secondLargest = largest; largest = value; mainId = id; }
          else if (value > secondLargest) secondLargest = value;
        }
        this.lastUniqueMain = mainId !== null && largest > 0 && largest > secondLargest;
        const span = now - rows[j].time;
        if (span >= p.minimum_evidence_s && mainId !== null) {
          rate = (s.total - rows[j].total) / span;
          this.lastConnRates = new Map();
          for (const [id, value] of growth) this.lastConnRates.set(id, value / span);
        }
      }
      const mainDelta = mainId !== null && previous.has(mainId) ? present.get(mainId) - previous.get(mainId) : 0;
      const currentFloor = p.activity_bytes * (rel - oldRel) / p.activity_window_s;
      const meaningful = mainDelta > 0 && mainDelta >= currentFloor;
      let candidate = false, reason;
      if (s.state === 'WAIT' || s.state === 'UNCERTAIN' || s.protected) {
        this.clearEpisode(); s.boundaryAnchor = null;
        reason = 'waiting_or_uncertain_or_protected';
      } else if (s.state === 'SETTLING') reason = 'settling_no_candidate';
      else {
        if (previousState === 'WAIT' || previousState === 'UNCERTAIN' || s.boundaryAnchor === null) {
          const b = before(rows, 'rel', rel - p.activity_window_s);
          let first = b + 1;
          while (first < rows.length - 1 && rows[first].amount <= 0) first++;
          s.boundaryAnchor = rows[Math.max(b, first - 1)].index;
        }
        const j = Math.max(anchorPosition(rows, s.boundaryAnchor), before(rows, 'rel', rel - p.recovery_window_s));
        shortSpan = rel - rows[j].rel;
        if (shortSpan + 1e-9 >= Math.min(p.minimum_evidence_s, p.recovery_window_s))
          shortRate = (s.total - rows[j].total) / shortSpan;
        if (rate === null) reason = 'insufficient_speed_evidence';
        else if (rate >= p.slow_Bps) { this.clearEpisode(); reason = 'window_speed_recovered'; }
        else {
          if (s.lowSince === null) s.lowSince = rel;
          if (s.emitted) reason = 'already_recorded_this_episode';
          else if (rel - s.lowSince < p.low_confirmation_s) reason = 'confirming_low_speed';
          else if (!meaningful) reason = 'current_growth_not_substantial';
          else if (s.holdUntil !== null && rel < s.holdUntil) reason = 'bounded_recovery_observation';
          else if (!s.recoveryUsed && shortRate !== null && shortRate >= p.slow_Bps) {
            s.recoveryUsed = true; s.holdUntil = rel + p.recovery_hold_s;
            reason = 'start_one_recovery_observation';
          } else { candidate = true; s.emitted = true; reason = 'productive_low_speed_candidate'; }
        }
      }
      return {
        index: s.index, elapsed_s: rel, state: s.state, candidate, protected: s.protected,
        reliable_read: reliable, phase_rate_Bps: rate, short_rate_Bps: shortRate,
        short_span_s: shortSpan, main_id: mainId, main_delta_bytes: mainDelta,
        current_growth_floor_bytes: currentFloor, recent_activity_bytes: recentBytes,
        observed_received_bytes: s.total, decision_reason: reason, low_since_s: s.lowSince,
        recovery_used: s.recoveryUsed, hold_until_s: s.holdUntil,
        new_or_growing: newOrGrowing, recently_productive: recentBytes >= p.activity_bytes,
        retained_samples: rows.length, action: 'record_only'
      };
    }
    checkpoint() { return JSON.stringify({version: 1, parameters: this.p, state: this.s}); }
    restore(text) {
      // Checkpoints are local measurements, never configuration or executable input.
      const fail = () => { this.discardEvidence(); this.protect(); return false; };
      try {
        if (typeof text !== 'string' || text.length > 65536) return fail();
        const data = JSON.parse(text), x = data.state;
        if (data.version !== 1 || JSON.stringify(data.parameters) !== JSON.stringify(this.p) || !x ||
            Object.keys(x).sort().join() !== Object.keys(this.s).sort().join()) return fail();
        for (const k of ['origin','lastTime','quietSince','lowSince','holdUntil'])
          if (x[k] !== null && !finite(x[k])) return fail();
        for (const k of ['phaseAnchor','boundaryAnchor','protectionAt'])
          if (x[k] !== null && (!Number.isSafeInteger(x[k]) || x[k] < -1 || x[k] > x.index)) return fail();
        if (!Number.isSafeInteger(x.index) || x.index < -1 || !integer(x.total) ||
            !integer(x.resumedBytes) || x.resumedBytes > this.p.resume_bytes ||
            !integer(x.positiveReads) || x.positiveReads > 2 ||
            !['WAIT','SETTLING','DOWNLOAD','UNCERTAIN'].includes(x.state)) return fail();
        for (const k of ['emitted','protected','recoveryUsed']) if (typeof x[k] !== 'boolean') return fail();
        const validPairs = pairs => Array.isArray(pairs) && pairs.length <= this.p.max_target_ids &&
          pairs.every(r => Array.isArray(r) && r.length === 2 && integer(r[0]) && integer(r[1])) &&
          new Set(pairs.map(r => r[0])).size === pairs.length;
        if (!validPairs(x.previous) || !Array.isArray(x.rows) || x.rows.length > this.p.max_snapshots) return fail();
        for (let i = 0; i < x.rows.length; i++) {
          const r = x.rows[i], prev = x.rows[i-1];
          if (!r || Object.keys(r).sort().join() !== 'amount,changes,index,rel,time,total' ||
              !integer(r.index) || !finite(r.time) || !finite(r.rel) || !integer(r.total) ||
              !integer(r.amount) || !validPairs(r.changes) || r.total > x.total || r.index > x.index ||
              (prev && (r.time <= prev.time || r.index <= prev.index || r.total < prev.total)) ||
              r.rel !== r.time - x.origin) return fail();
        }
        const last = x.rows[x.rows.length-1];
        if (last && (last.time !== x.lastTime || last.total !== x.total || last.index !== x.index)) return fail();
        if (x.state === 'DOWNLOAD' && (!last || x.phaseAnchor === null || x.boundaryAnchor === null)) return fail();
        this.s = x;
        return true;
      } catch (_) { return fail(); }
    }
  }
  return {Detector, DEFAULTS};
}));

};
__factories["src/core/adapter"]=function(module,exports,require){
/* Strict mapping of the verified TV response, including opaque TLS authorities. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VidHubAdapter = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  function value(object, path) {
    if (!Array.isArray(path) || path.length < 1 || path.length > 4 ||
        path.some(k => typeof k !== 'string' || ['__proto__','prototype','constructor'].includes(k)))
      throw new Error('invalid_schema_path');
    let out = object;
    for (const key of path) {
      if (!out || typeof out !== 'object' || !Object.prototype.hasOwnProperty.call(out, key))
        throw new Error('schema_field_missing');
      out = out[key];
    }
    return out;
  }
  function endpoint(text) {
    if (typeof text !== 'string' || text.length > 32768 || /[\\\s]/.test(text)) return null;
    // Narrow parser avoids unavailable WebView URL APIs. No userinfo or escaped host.
    // TV opaque TLS requests expose exactly host:port, without a URL scheme.
    // Accept only the complete authority in this form, never a path or userinfo.
    const match = /^https:\/\/([^/?#]+)(?:[/?#]|$)/i.exec(text) ||
      /^([a-z0-9.-]+:\d+)$/i.exec(text);
    if (!match || /[@%\[\]]/.test(match[1])) return null;
    const parts = match[1].split(':');
    if (parts.length > 2 || !/^[a-z0-9.-]+$/i.test(parts[0]) ||
        (parts.length === 2 && !/^\d+$/.test(parts[1]))) return null;
    const port = parts.length === 2 ? Number(parts[1]) : 443;
    return port >= 1 && port <= 65535 ? {host: parts[0].toLowerCase(), port} : null;
  }
  function create(schema, scope=null) {
    const target=scope===null?require('./target-scope').defaults():require('./target-scope').validate(scope);
    if (!schema || schema.verified !== true) throw new Error('http_schema_unverified');
    const fields = ['id','url','inBytes','local','deviceName','completed','failed'];
    if (!schema.fields || fields.some(k => !Array.isArray(schema.fields[k])))
      throw new Error('http_schema_incomplete');
    return payload => {
      const rows = value(payload, schema.rowsPath);
      if (!Array.isArray(rows) || rows.length > 10000) throw new Error('unexpected_response_size_or_shape');
      const selected = [];
      for (const row of rows) {
        const dest = endpoint(value(row, schema.fields.url));
        if (!dest || dest.host !== target.host || dest.port !== target.port) continue;
        const mapped = {host: dest.host, port: dest.port};
        for (const key of fields) if (key !== 'url') mapped[key] = value(row, schema.fields[key]);
        if (typeof mapped.local !== 'boolean' || typeof mapped.deviceName !== 'string' ||
            typeof mapped.completed !== 'boolean' || typeof mapped.failed !== 'boolean')
          throw new Error('invalid_identity_or_status');
        if (!mapped.local || mapped.deviceName !== target.deviceName || mapped.completed || mapped.failed) continue;
        if (!Number.isSafeInteger(mapped.id) || mapped.id < 0 ||
            !Number.isSafeInteger(mapped.inBytes) || mapped.inBytes < 0) throw new Error('invalid_counter');
        selected.push(mapped);
        if (selected.length > 8) throw new Error('target_capacity');
      }
      return selected;
    };
  }
  return {create, endpoint};
}));

};
__factories["src/core/runner"]=function(module,exports,require){
/* Finite read-only worker. Dependencies are injected; no Surge globals here. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./detector'));
  else root.VidHubRunner = factory(root.VidHubDetector);
}(typeof globalThis !== 'undefined' ? globalThis : this, function (core) {
  'use strict';
  const bytes = s => {
    let n = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c < 128) n++;
      else if (c < 2048) n += 2;
      else if (c >= 0xD800 && c <= 0xDBFF && i + 1 < s.length &&
          s.charCodeAt(i+1) >= 0xDC00 && s.charCodeAt(i+1) <= 0xDFFF) { n += 4; i++; }
      else n += 3;
    }
    return n;
  };
  class Cadence {
    constructor(fastMs, idleMs, adaptive) {
      this.fastMs = fastMs; this.idleMs = idleMs; this.adaptive = adaptive;
      this.period = fastMs; this.fastUntil = null;
    }
    next(point, now) {
      if (!this.adaptive) return this.fastMs;
      if (this.fastUntil === null) this.fastUntil = now + 1000;
      if (this.period === this.idleMs && point.new_or_growing) this.fastUntil = now + 1000;
      this.period = point.state === 'DOWNLOAD' || point.state === 'SETTLING' ||
        point.recently_productive || now < this.fastUntil
        ? this.fastMs : this.idleMs;
      return this.period;
    }
  }
  function start(options) {
    const o = Object.assign({durationMs: 29700, fastMs: 100, idleMs: 1000,
      watchdogMs: 1000, adaptive: false, maxEvents: 64, scope: 'local-test'}, options);
    for (const k of ['now','schedule','read','save','done'])
      if (typeof o[k] !== 'function') throw new Error('missing_worker_dependency');
    for (const k of ['durationMs','fastMs','idleMs','watchdogMs','maxEvents'])
      if (!Number.isFinite(o[k]) || o[k] <= 0) throw new Error('invalid_worker_limit');
    if (o.durationMs > 29700 || o.fastMs < 50 || o.idleMs < o.fastMs ||
        o.watchdogMs > 1000 || o.maxEvents > 64 || !Number.isInteger(o.maxEvents) ||
        o.parameters && o.parameters.quarantine_unreliable_intervals === false)
      throw new Error('unsafe_worker_limit');
    const detector = new core.Detector(o.parameters), cadence = new Cadence(o.fastMs, o.idleMs, o.adaptive);
    const started = o.now(), deadline = started + o.durationMs;
    let ended = false, inFlight = false, token = 0, lastClock = started, previousState = null;
    const events = [];
    const stats = {reads: 0, samples: 0, candidates: 0, maxReadMs: 0,
      maxHistory: 0, maxInFlight: 0, checkpointWrites: 0, restored: false};
    if (o.checkpoint) {
      try {
        if (bytes(o.checkpoint) > 65536) throw new Error('checkpoint_too_large');
        const saved = JSON.parse(o.checkpoint);
        if (saved.version !== 1 || saved.scope !== o.scope || typeof saved.core !== 'string')
          throw new Error('checkpoint_scope');
        stats.restored = detector.restore(saved.core);
      } catch (_) { stats.restored = false; }
    }
    if (!stats.restored) { detector.discardEvidence(); detector.protect(); }
    function finish(reason, discard) {
      if (ended) return;
      ended = true; token++;
      if (discard) detector.discardEvidence();
      const snapshot = JSON.stringify({version: 1, scope: o.scope, core: detector.checkpoint(), events});
      let persisted = false;
      if (bytes(snapshot) <= 65536) {
        try { stats.checkpointWrites++; persisted = o.save(snapshot) === true; } catch (_) { /* local failure */ }
      }
      o.done(Object.assign({}, stats, {reason, persisted, checkpointBytes: bytes(snapshot)}));
    }
    function clockOK(now) {
      if (!Number.isFinite(now) || now < lastClock) { finish('clock_discontinuity', true); return false; }
      lastClock = now;
      if (now >= deadline) { finish('batch_complete', inFlight); return false; }
      return true;
    }
    function tick() {
      if (ended) return;
      const begin = o.now();
      if (!clockOK(begin)) return;
      if (inFlight) { finish('unexpected_overlap', true); return; }
      // A final short read may finish; the independent deadline drops late callbacks.
      // Reserving a full 250 ms here would create a >500 ms gap every 30 s at 10 Hz.
      if (deadline - begin < Math.min(100, o.fastMs)) { finish('batch_complete', false); return; }
      inFlight = true; stats.reads++; stats.maxInFlight = 1;
      const generation = ++token;
      let settled = false;
      o.schedule(() => {
        if (!ended && !settled && generation === token) finish('read_timeout', true);
      }, Math.min(o.watchdogMs, deadline - begin));
      try {
        o.read((error, targets) => {
          if (ended || settled || generation !== token) return;
          settled = true; inFlight = false;
          const end = o.now();
          if (!clockOK(end)) return;
          if (error) { finish('read_or_schema_error', true); return; }
          const point = detector.ingest({time_s: (begin + end) / 2000,
            read_ms: end - begin, targets});
          stats.samples++; stats.maxReadMs = Math.max(stats.maxReadMs, end - begin);
          stats.maxHistory = Math.max(stats.maxHistory, point.retained_samples || 0);
          if (point.candidate) stats.candidates++;
          if (previousState !== point.state || point.candidate ||
              point.decision_reason === 'start_one_recovery_observation') {
            events.push({at_s: point.elapsed_s === undefined ? null : point.elapsed_s,
              state: point.state, id: point.main_id === undefined ? null : point.main_id,
              candidate: point.candidate, reason: point.decision_reason,
              rate_Bps: point.phase_rate_Bps === undefined ? null : point.phase_rate_Bps});
            if (events.length > o.maxEvents) events.shift();
          }
          previousState = point.state;
          if (typeof o.onPoint === 'function') o.onPoint(point); // Local test harness only.
          if (point.needs_baseline) { finish('invalid_sample', true); return; }
          const interval = cadence.next(point, end);
          o.schedule(tick, Math.max(1, begin + interval - end));
        });
      } catch (_) { finish('read_callback_failure', true); }
    }
    o.schedule(() => finish('batch_complete', inFlight), o.durationMs);
    tick();
    return {stop: () => finish('stopped_observer_only', true)};
  }
  return {start, Cadence, byteLength: bytes};
}));

};
__factories["src/policy/retry-rearm-policy"]=function(module,exports,require){
// Offline candidate only. No controller, network, authorization or action I/O.
// A fixed window follows our own action. The original detector, connection
// identity check and final revalidation remain necessary for any real action.
'use strict';
const DEFAULTS=Object.freeze({observation_s:5,maximum_gap_s:.5,maximum_read_ms:250,slow_Bps:2000000});
const finite=n=>typeof n==='number' && Number.isFinite(n);
function uniqueMain(frame) {
  const rows=frame.targets.filter(x=>x && x.id===frame.point.main_id);
  if(rows.length!==1)return false;
  const r=rows[0];
  return Number.isSafeInteger(r.id) && r.id>=0 && finite(r.started) && r.started>0 &&
    Number.isSafeInteger(r.engine) && r.engine>=0;
}
class RetryRearm {
  constructor(options={}) {
    this.p=Object.assign({},DEFAULTS,options);
    if(Object.keys(this.p).some(k=>!(k in DEFAULTS)) ||
       Object.values(this.p).some(x=>!finite(x)||x<=0) || this.p.slow_Bps!==DEFAULTS.slow_Bps)
      throw Error('invalid_rearm_parameters');
    this.actionAt=null;this.lastClock=null;
  }
  afterAction(time_s) {
    if(!finite(time_s) || (this.lastClock!==null && time_s<this.lastClock))throw Error('invalid_action_time');
    this.actionAt=time_s;this.lastClock=time_s;
  }
  view(retry_allowed=false,reason='awaiting_fresh_measurement') {
    const elapsed=this.actionAt===null?null:Math.max(0,this.lastClock-this.actionAt);
    return {retry_allowed,reason,observation_s:this.p.observation_s,
      window_start_s:this.actionAt,window_end_s:this.actionAt===null?null:this.actionAt+this.p.observation_s,
      window_elapsed_s:elapsed,window_remaining_s:elapsed===null?0:Math.max(0,this.p.observation_s-elapsed),
      window_complete:elapsed===null || elapsed+1e-9>=this.p.observation_s};
  }
  ingest(frame) {
    if(!frame || !finite(frame.time_s) || !finite(frame.read_ms) || frame.read_ms<0 ||
       !frame.point || !Array.isArray(frame.targets))throw Error('invalid_rearm_frame');
    const time=frame.time_s,p=frame.point;
    const gap=this.lastClock!==null && (!(time>this.lastClock) || time-this.lastClock>this.p.maximum_gap_s);
    this.lastClock=this.lastClock===null?time:Math.max(this.lastClock,time);
    // Bad measurements block this decision but never extend the fixed deadline.
    if(gap || p.reliable_read!==true || frame.read_ms>this.p.maximum_read_ms)
      return this.view(false,'unreliable_current_measurement');
    if(!this.view().window_complete)return this.view(false,'fixed_reconnect_observation');
    // Expiry alone cannot qualify idle, near-zero or ambiguous traffic.
    if(p.state!=='DOWNLOAD' || p.protected!==false || frame.unique_main!==true || !uniqueMain(frame))
      return this.view(false,'no_eligible_download');
    return this.view(true,this.actionAt===null?'no_own_action_yet':'fixed_observation_complete');
  }
}
module.exports={RetryRearm,DEFAULTS};

};
__factories["src/policy/download-startup-policy"]=function(module,exports,require){
// Offline candidate only. Raw filtered counters and existing detector output in;
// an additional startup veto out. No network, timers, controller, or action I/O.
'use strict';
const DEFAULTS=Object.freeze({near_zero_Bps:40960,quiet_window_s:.4,quiet_confirm_s:.6,
  maximum_gap_s:.5,maximum_read_ms:250,max_targets:8,max_history:64});
const finite=x=>typeof x==='number'&&Number.isFinite(x);
function key(row){
  if(!row||!Number.isSafeInteger(row.id)||row.id<0||!finite(row.started)||row.started<=0||
    !Number.isSafeInteger(row.engine)||row.engine<0||!Number.isSafeInteger(row.inBytes)||row.inBytes<0)
    throw Error('invalid_target');
  return `${row.id}/${row.started}/${row.engine}`;
}
class DownloadStartup {
  constructor(options={}){
    this.p={...DEFAULTS,...options};
    // Deliberately no default duration: the local comparison must choose it.
    if(!finite(this.p.startup_s)||this.p.startup_s<=0||this.p.startup_s>10||
       Object.keys(options).some(k=>!(k in DEFAULTS)&&k!=='startup_s')||
       Object.values(this.p).some(v=>!finite(v)||v<=0)||
       this.p.near_zero_Bps>=2000000||
       !Number.isInteger(this.p.max_targets)||!Number.isInteger(this.p.max_history))throw Error('invalid_parameters');
    this.clock=null;this.previous=null;this.history=[];this.tracks=new Map();
    this.quietSince=null;this.waiting=false;this.waitOrigin=null;
    this.start=null;this.end=null;this.source=null;this.episode=0;this.awaitOwnSuccessor=false;
  }
  clearEvidence(){
    this.previous=null;this.history=[];this.tracks=new Map();
    this.quietSince=null;this.waiting=false;this.waitOrigin=null;
    // A missing read is not a new waiting period, and cannot extend a deadline.
  }
  afterAction(t){
    if(!finite(t)||(this.clock!==null&&t<this.clock))throw Error('invalid_action_time');
    this.clock=t;this.clearEvidence();this.start=null;this.end=null;this.source=null;
    this.awaitOwnSuccessor=true;
    // Existing RetryRearm owns the unchanged five seconds from command dispatch.
  }
  view(reliable,reason,extra={}){
    const remaining=this.end===null?0:Math.max(0,this.end-this.clock);
    return {startup_permits_retry:reliable&&!this.waiting&&remaining<=1e-9,
      reason:!reliable?reason:this.waiting?'confirmed_near_zero_wait':remaining>1e-9?'natural_download_startup':reason,
      waiting:this.waiting,episode:this.episode,start_s:this.start,end_s:this.end,
      source:this.source,remaining_s:remaining,awaiting_own_successor:this.awaitOwnSuccessor,...extra};
  }
  ingest(f){
    if(!f||!finite(f.time_s)||!finite(f.read_ms)||f.read_ms<0||!Array.isArray(f.targets)||!f.point)
      throw Error('invalid_frame');
    const t=f.time_s;
    if(this.clock!==null&&t<=this.clock){this.clearEvidence();return this.view(false,'non_increasing_clock');}
    this.clock=t;
    let current;
    try{
      if(f.targets.length>this.p.max_targets)throw Error();
      current=new Map(f.targets.map(r=>[key(r),r]));
      if(current.size!==f.targets.length)throw Error();
    }catch(_){this.clearEvidence();return this.view(false,'invalid_identity');}
    const prev=this.previous,dt=prev===null?null:t-prev.time;
    const reliable=f.point.reliable_read===true&&f.read_ms<=this.p.maximum_read_ms&&
      (prev===null||(dt>0&&dt<=this.p.maximum_gap_s&&prev.read_ms<=this.p.maximum_read_ms));
    const decreased=prev&&[...current].some(([k,r])=>prev.rows.has(k)&&r.inBytes<prev.rows.get(k).inBytes);
    if(!reliable||decreased){this.clearEvidence();return this.view(false,'unreliable_current_measurement');}
    let amount=0,unknownInitialBytes=false;
    const nextTracks=new Map();
    for(const [k,r] of current){
      const old=prev?.rows.get(k),oldTrack=this.tracks.get(k);
      const delta=old?r.inBytes-old.inBytes:0;
      const track=oldTrack?{...oldTrack}:{seen:t,seenWithBaseline:prev!==null,resumeAnchor:null};
      amount+=delta;
      if(!old&&r.inBytes>0)unknownInitialBytes=true;
      if(this.waiting&&delta>0&&dt>0&&delta/dt>this.p.near_zero_Bps&&track.resumeAnchor===null)
        track.resumeAnchor=prev.time;
      nextTracks.set(k,track);
    }
    this.tracks=nextTracks;this.previous={time:t,read_ms:f.read_ms,rows:current};
    if(prev===null||unknownInitialBytes){
      this.history=[{t,total:0}];this.quietSince=null;
      // New-ID initial bytes cannot establish quiet. An already observed wait
      // remains valid; the next fresh increment may confirm its new download.
      return this.view(false,'fresh_counter_baseline');
    }
    const total=(this.history.at(-1)?.total||0)+amount;
    this.history.push({t,total});
    while(this.history.length>1&&this.history[1].t<=t-this.p.quiet_window_s)this.history.shift();
    if(this.history.length>this.p.max_history){this.clearEvidence();return this.view(false,'history_capacity');}
    const span=t-this.history[0].t;
    const rate=span+1e-9>=this.p.quiet_window_s?(total-this.history[0].total)/span:null;
    const substantial=f.point.state==='DOWNLOAD'&&f.point.protected===false&&f.unique_main===true&&
      f.point.main_delta_bytes>0&&f.point.main_delta_bytes>=f.point.current_growth_floor_bytes;
    const mains=[...current].filter(([,r])=>r.id===f.point.main_id);
    if(this.awaitOwnSuccessor){
      if(substantial&&mains.length===1){this.awaitOwnSuccessor=false;this.quietSince=null;
        this.history=[{t,total:0}];return this.view(true,'own_successor_uses_existing_action_window',{own_successor_resumed:true});}
      return this.view(true,'awaiting_own_successor_existing_gate_applies');
    }
    let confirmedNow=false;
    if(rate!==null&&rate<=this.p.near_zero_Bps){
      if(this.quietSince===null)this.quietSince=t;
      if(!this.waiting&&t-this.quietSince+1e-9>=this.p.quiet_confirm_s){
        this.waiting=true;this.waitOrigin=this.quietSince;confirmedNow=true;
        for(const track of this.tracks.values())track.resumeAnchor=null;
      }
    }else this.quietSince=null;
    if(this.waiting&&substantial&&mains.length===1&&!confirmedNow){
      const track=this.tracks.get(mains[0][0]);
      // A new ID during the confirmed wait starts at first appearance, including
      // tiny early bytes. A reused ID starts at the bracket of substantive growth.
      const isNew=track.seenWithBaseline&&track.seen>=this.waitOrigin;
      const start=isNew?track.seen:track.resumeAnchor;
      if(start===null)return this.view(false,'resume_anchor_not_observed',{near_zero_rate_Bps:rate});
      this.start=start;this.end=start+this.p.startup_s;this.source=isNew?'new_connection_first_seen':'reused_connection_growth_bracket';
      this.waiting=false;this.waitOrigin=null;this.quietSince=null;this.episode++;
      return this.view(true,'natural_startup_complete',{episode_started:true,near_zero_rate_Bps:rate});
    }
    if(this.waiting&&rate!==null&&rate<=this.p.near_zero_Bps){
      // A tiny unrelated pulse long before real download must not consume a
      // reused connection's eventual startup window.
      for(const track of this.tracks.values())if(track.resumeAnchor!==null&&
        t-track.resumeAnchor>this.p.quiet_window_s+this.p.quiet_confirm_s)track.resumeAnchor=null;
    }
    return this.view(true,'no_new_startup_veto',{wait_confirmed_now:confirmedNow,near_zero_rate_Bps:rate});
  }
}
module.exports={DownloadStartup,DEFAULTS};

};
__factories["src/policy/recovery-review-policy"]=function(module,exports,require){
'use strict';
// Candidate policy only, enabled by the explicit long-v1 task profile.
// A stagnant successor is a separate decision; ordinary WAIT stays protected.
const {retainPlaybackPairs,observePlayback,playbackHold,FAST_HISTORY_SECONDS,RECENT_FAST_SECONDS}=require('./playback-policy');
const DEFAULTS=Object.freeze({observation_s:5,stall_s:3,tracking_s:30,max_rescues:1,
  progress_s:1,progress_bytes:65536,near_zero_Bps:40960,dip_s:1.5,fast_memory_s:RECENT_FAST_SECONDS,
  successor_min_ramp_s:2.5,sibling_fast_memory_s:5,sibling_degraded_memory_s:.5,fast_history_s:FAST_HISTORY_SECONDS});
const fp=r=>`${r.id}/${r.started}/${r.engine}`;
const fresh=()=>({actionAt:null,old:null,known:[],successor:null,previous:null,quietAt:null,
  progressSeconds:0,progressBytes:0,started:false,resumed:false,disarmed:null,rescues:0,fast:null,
  hadTarget:false,emptyAt:null,emptyLast:null,entryAt:null});
// Use the replacement observer's preceding frame so handoffs need no second counter map.
function observeTrickle(f,previous,s,rates,slowBps){
  const tr=s.trickle;
  if(!tr||f.playbackPolicy!=='dominant-download')return;
  const healthy=f.point.reliable_read&&((Number.isFinite(f.point.phase_rate_Bps)&&f.point.phase_rate_Bps>=slowBps)||
    !!(rates&&[...rates.values()].some(rate=>rate>=slowBps)));
  if(tr.used){
    if(healthy)delete s.trickle;
    return;
  }
  function abort(reason){
    f.trickleAbort=reason;
    delete s.trickle;
  }
  if(healthy)return abort('healthy_download');
  if(s.establishedMain)return abort('established_main');
  if(s.siblingFast)return abort('sibling_fast_stream_active');
  if(!f.rearm.window_complete)return;
  if(!f.point.reliable_read)return tr.at===null?undefined:abort('read_gap');
  if(tr.at===null){
    if(f.time_s-s.actionAt>10)return abort('baseline_expired');
    tr.at=f.time_s;return;
  }
  const dt=previous?f.time_s-previous.time_s:Infinity;
  if(!(dt>0&&dt<=.5))return abort('read_gap');
  if(tr.id===null&&tr.cand){
    const live=new Set(f.targets.map(fp));
    for(const k of Object.keys(tr.cand))if(!live.has(k))delete tr.cand[k];
    if(!Object.keys(tr.cand).length)delete tr.cand;
  }
  const before=new Map(previous.targets.map(r=>[fp(r),r.inBytes]));
  let total=0,own=0;
  for(const row of f.targets){
    const id=fp(row),old=before.get(id);
    // Only charge a first sighting's bytes when its birth was inside this interval.
    const delta=old!==undefined?Math.max(0,row.inBytes-old):row.started>=f.time_s-dt?row.inBytes:0;
    if(!Number.isSafeInteger(total+delta)||!Number.isSafeInteger(tr.total+total+delta))return abort('counter_overflow');
    total+=delta;
    if(tr.id===null){
      if(delta>0&&!s.known.includes(id)){
        const c=tr.cand??(tr.cand={});
        if(id in c||Object.keys(c).length<8)c[id]=(c[id]??0)+delta;
      }
    }else if(id===tr.id)own=delta;
  }
  if(tr.id!==null&&!f.targets.some(r=>fp(r)===tr.id))return abort('successor_lost');
  if(tr.id!==null&&s.roles?.sides[tr.id])return abort('observed_secondary_download');
  tr.bytes+=own;tr.total+=total;
  const elapsed=f.time_s-tr.at;
  if(elapsed<6)return;
  if(tr.id===null){
    const present=new Set(f.targets.map(fp));
    let bestId=null,bestBytes=0;
    for(const [id,bytes] of Object.entries(tr.cand??{}))
      if(present.has(id)&&!s.roles?.sides[id]&&bytes>bestBytes){bestId=id;bestBytes=bytes;}
    if(!bestId)return abort('insufficient_bin_growth');
    tr.id=bestId;tr.bytes=bestBytes;delete tr.cand;
  }
  if(tr.bytes>=slowBps*elapsed)return abort('healthy_download');
  if(tr.bytes<32768)return abort('insufficient_bin_growth');
  if(tr.bytes<tr.total*.75)return abort('insufficient_bin_share');
  tr.bins=Math.min(3,tr.bins+1);tr.at=f.time_s;
  tr.minBytes=Math.min(tr.minBytes??tr.bytes,tr.bytes);
  tr.minShare=Math.min(tr.minShare??1,tr.bytes/tr.total);
  tr.bytes=0;tr.total=0;
}
class RecoveryReview {
  constructor(slowBps=2000000,continuous=false){this.slowBps=slowBps;this.continuous=continuous;this.s=fresh();}
  afterAction(action,t,playbackPolicy){
    const trickleUsed=this.s.trickle?.used||action.decision?.reason==='post_retry_slow_trickle';
    const rescue=action.decision?.reason==='stalled_own_successor';
    const used=this.s.resumed?0:this.s.rescues;
    const priorRoles=this.s.roles,main=this.s.establishedMain;
    const old=fp(action.connection),prevSf=this.s.siblingFast,prevFh=this.s.fastHistory;
    this.s={...fresh(),actionAt:t,old,known:action.pre_action_targets.map(fp),
      rescues:rescue?used+1:used,hadTarget:true};
    if(this.continuous){
      if(playbackPolicy==='dominant-download')this.s.trickle=trickleUsed?{used:true}:
        {id:null,at:null,bins:0,bytes:0,total:0,minBytes:null,minShare:null};
      const keep=(m,ttl)=>{
        if(!m||typeof m!=='object'||Array.isArray(m)||'id' in m)return null;
        const out={};
        for(const [k,at] of Object.entries(m))if(k!==old&&t-at<=ttl)out[k]=at;
        return Object.keys(out).length?out:null;
      };
      const sf=keep(prevSf,DEFAULTS.sibling_fast_memory_s),fh=keep(prevFh,DEFAULTS.fast_history_s);
      if(main&&main.id!==old)this.s.establishedMain=main;
      retainPlaybackPairs(this.s,priorRoles,id=>id!==old);
      if(sf)this.s.siblingFast=sf;
      if(fh)this.s.fastHistory=fh;
    }
    if(action.pre_action_targets.length!==1)this.s.disarmed='successor_lost_or_ambiguous';
  }
  clearAbsence(){this.s.emptyAt=null;this.s.emptyLast=null;}
  ingest(f,connRates=null,maxEmptyGap=1.5,previous=null){
    const s=this.s,p=f.point,t=f.time_s;
    // Absence polling is outside the speed detector's 0.5 s limit.
    // Observe absence explicitly so a later viewing session still gets its
    // existing four seconds from first appearance. Continuous ID churn does not.
    if(f.read_ms<=250&&f.targets.length===0){
      if(s.emptyLast===null||t-s.emptyLast>maxEmptyGap)s.emptyAt=t;
      s.emptyLast=t;
      if(this.continuous&&s.emptyLast-s.emptyAt>=.6)s.hadTarget=false;
    }else if(f.targets.length){
      const ownPending=s.actionAt!==null&&!s.started&&!s.disarmed&&t-s.actionAt<=DEFAULTS.tracking_s;
      if(!ownPending&&(!s.hadTarget||(s.emptyAt!==null&&s.emptyLast-s.emptyAt>=.6)))s.entryAt=t;
      s.hadTarget=true;s.emptyAt=null;s.emptyLast=null;
    }else {s.emptyAt=null;s.emptyLast=null;}
    const present=this.continuous?new Set(f.targets.map(fp)):null;
    if(this.continuous&&s.actionAt!==null){
      const seen=s.postActionSeen?{...s.postActionSeen}:{};
      const inPostActionWindow=t-s.actionAt<=DEFAULTS.tracking_s;
      for(const k of Object.keys(seen))
        if(!present.has(k)||(!inPostActionWindow&&t-seen[k]>=DEFAULTS.successor_min_ramp_s))delete seen[k];
      if(inPostActionWindow){
        for(const r of f.targets){
          const k=fp(r);
          if(!s.known.includes(k)&&!(k in seen)&&Object.keys(seen).length<8)seen[k]=t;
        }
      }
      if(Object.keys(seen).length)s.postActionSeen=seen;else delete s.postActionSeen;
    }
    if(s.actionAt!==null&&p.reliable_read&&p.state==='DOWNLOAD'&&!p.protected&&f.unique_main&&p.main_delta_bytes>0)
      s.started=true;
    if(p.reliable_read&&p.state==='DOWNLOAD'&&f.unique_main&&p.phase_rate_Bps>=this.slowBps){
      const r=f.targets.find(x=>x.id===p.main_id);
      if(r)s.fast={id:fp(r),at:t};
    }else if(p.state==='WAIT')s.fast=null;
    if(this.continuous){
      const sf=s.siblingFast&&!('id' in s.siblingFast)?{...s.siblingFast}:{};
      for(const k of Object.keys(sf))if(!present.has(k)||t-sf[k]>DEFAULTS.sibling_fast_memory_s)delete sf[k];
      const fh=s.fastHistory&&!Array.isArray(s.fastHistory)?{...s.fastHistory}:{};
      for(const k of Object.keys(fh))if(!present.has(k)||t-fh[k]>DEFAULTS.fast_history_s)delete fh[k];
      if(p.reliable_read&&p.state==='DOWNLOAD'&&connRates){
        for(const r of f.targets){
          if((connRates.get(r.id)??0)>=this.slowBps*2){
            const k=fp(r);
            sf[k]=t;
            if(Object.keys(sf).length>8){
              const oldest=Object.entries(sf).sort((a,b)=>a[1]-b[1])[0][0];
              delete sf[oldest];
            }
            fh[k]=t;
            if(Object.keys(fh).length>8){
              const oldest=Object.entries(fh).sort((a,b)=>a[1]-b[1])[0][0];
              delete fh[oldest];
            }
          }
        }
      }
      if(Object.keys(sf).length)s.siblingFast=sf;else delete s.siblingFast;
      if(Object.keys(fh).length)s.fastHistory=fh;else delete s.fastHistory;
      observePlayback(f,connRates,s,this.slowBps);
      observeTrickle(f,previous,s,connRates,this.slowBps);
    }
    if(s.actionAt===null||s.resumed||s.disarmed)return;
    if(t-s.actionAt>DEFAULTS.tracking_s){s.disarmed='recovery_tracking_expired';return;}
    // Multiple possible successors or disappearance cannot establish lineage.
    if(f.targets.length!==1||s.known.includes(fp(f.targets[0]))){
      if(s.successor!==null)s.disarmed='successor_lost_or_ambiguous';
      s.previous=null;s.quietAt=null;return;
    }
    const r=f.targets[0],id=fp(r);
    if(s.successor===null&&r.inBytes>=DEFAULTS.progress_bytes)s.started=true;
    if(s.successor!==null&&s.successor!==id){s.disarmed='successor_changed';return;}
    s.successor=id;
    const prior=s.previous,dt=prior?t-prior.t:null,delta=prior?r.inBytes-prior.bytes:null;
    const reliable=p.reliable_read===true&&f.read_ms<=250&&prior&&prior.readMs<=250&&dt>0&&dt<=.5&&delta>=0;
    s.previous={t,bytes:r.inBytes,readMs:f.read_ms};
    if(!reliable){s.quietAt=null;return;}
    if(delta/dt>=DEFAULTS.near_zero_Bps){
      s.progressSeconds+=dt;s.progressBytes+=delta;s.quietAt=null;
      if(s.progressSeconds+1e-9>=DEFAULTS.progress_s&&s.progressBytes>=DEFAULTS.progress_bytes){
        s.resumed=true;s.rescues=0;
      }
    }else if(s.quietAt===null)s.quietAt=prior.t;
  }
  consider(f){
    const s=this.s,t=f.time_s;
    if(f.playbackPolicy==='dominant-download'&&s.trickle?.bins===3&&t-s.trickle.at<=.5&&f.rearm.window_complete){
      const tr=s.trickle,row=f.targets.find(r=>fp(r)===tr.id);
      if(row&&(f.point.main_id===null||f.point.main_id===row.id)&&!(tr.total>0&&tr.bytes<tr.total*.75))
        return {row,reason:'post_retry_slow_trickle',trickleTotal:tr.total};
    }
    if(s.actionAt===null||s.started||s.resumed||s.disarmed)return null;
    if(t-s.actionAt<DEFAULTS.observation_s||!f.rearm.window_complete)return null;
    if(s.rescues>=DEFAULTS.max_rescues)return {row:null,reason:'recovery_rescue_budget_exhausted'};
    if(!f.point.reliable_read||f.read_ms>250||s.quietAt===null||t-s.quietAt<DEFAULTS.stall_s||
      f.targets.length!==1||fp(f.targets[0])!==s.successor)return null;
    // A normal productive candidate uses the ordinary measurement path.
    if(f.point.state==='DOWNLOAD'&&!f.point.protected)return null;
    return {row:f.targets[0],reason:'stalled_own_successor'};
  }
  entryStartupActive(timeS){
    return this.s.entryAt!==null&&timeS-this.s.entryAt<4;
  }
  filter(f,d,connRates){
    const fast=this.s.fast,p=f.point;
    if(d.row&&this.entryStartupActive(f.time_s))
      return {row:null,reason:'natural_download_startup'};
    if(this.continuous&&d.row&&this.s.actionAt!==null){
      const seenAt=this.s.postActionSeen?.[fp(d.row)];
      if(seenAt!=null&&f.time_s-seenAt<DEFAULTS.successor_min_ramp_s)
        return {row:null,reason:'successor_min_ramp_observation'};
    }
    if(this.continuous&&d.row&&this.s.siblingFast){
      const selfId=fp(d.row),present=new Set(f.targets.map(fp));
      const fhAt=this.s.fastHistory&&!Array.isArray(this.s.fastHistory)?this.s.fastHistory[selfId]:null;
      const degradedSelf=fhAt!=null&&f.time_s-fhAt<=DEFAULTS.fast_history_s;
      const memS=degradedSelf?DEFAULTS.sibling_degraded_memory_s:DEFAULTS.sibling_fast_memory_s;
      for(const [k,at] of Object.entries(this.s.siblingFast)){
        if(k!==selfId&&present.has(k)&&f.time_s-at<=memS)
          return {row:null,reason:'sibling_fast_stream_active'};
      }
    }
    if(d.row&&fast&&fast.id===fp(d.row)&&f.time_s-fast.at<=DEFAULTS.fast_memory_s&&
      p.low_since_s!==null&&p.elapsed_s-p.low_since_s<DEFAULTS.dip_s)
      return {row:null,reason:'recent_fast_dip_confirmation'};
    return (this.continuous&&d.row&&playbackHold(f,d.row,this.s,this.slowBps,connRates))||d;
  }
}
module.exports={RecoveryReview,DEFAULTS};

};
__factories["src/policy/playback-policy"]=function(module,exports,require){
'use strict';

const fingerprint=row=>`${row.id}/${row.started}/${row.engine}`;
const LEAD_SECONDS=2, MATURE_DIP_SECONDS=3, DEEP_SECONDS=1;
const FAST_HISTORY_SECONDS=20, RECENT_FAST_SECONDS=10;

// Require two minutes of threshold-volume before a quiet incumbent can delay a new flow.
const MAIN_VOLUME_SECONDS=128, SMALL_VOLUME_SECONDS=2;
const NEW_FLOW_SECONDS=12, MAX_CONTEST_SECONDS=60, SHORT_RAMP_SECONDS=2;
const VIDHUB_SMALL_VOLUME_SECONDS=5, VIDHUB_NEW_FLOW_SECONDS=30;

function smallChallenger(row,peer,smallVolume){
  return row.inBytes<smallVolume&&row.inBytes*8<=peer.inBytes;
}

function observeAppleHistory(f,rates,state,slowBps){
  const {targets,point:p,time_s:t}=f;
  const vidhub=f.playbackPolicy==='mature-download';
  let main=state.establishedMain;
  let peer=main&&targets.find(r=>fingerprint(r)===main.id);
  if(main&&!peer){delete state.establishedMain;main=null;}
  const leader=targets.find(r=>r.id===p.main_id);
  const leaderRate=leader?(rates?.get(leader.id)??0):0;
  const dominantActive=p.reliable_read&&p.state==='DOWNLOAD'&&f.unique_main&&leader&&p.main_delta_bytes>0&&
    leaderRate>=p.phase_rate_Bps*.75;
  const fast=dominantActive&&leaderRate>=slowBps*2;
  // VidHub's sole paused main can predate the snapshot's playback history.
  const sole=targets.length===1?targets[0]:null;
  const soleWait=sole&&p.reliable_read&&p.state==='WAIT';
  const bootstrap=soleWait&&(vidhub||t>sole.started&&sole.inBytes/(t-sole.started)>=slowBps);
  const incumbent=fast?leader:(bootstrap?sole:null);
  if(incumbent&&incumbent.inBytes>=slowBps*MAIN_VOLUME_SECONDS){
    const id=fingerprint(incumbent);
    if(main?.id!==id)main=state.establishedMain={id,challengedAt:null,lastFastAt:null};
    peer=incumbent;
    if(fast){main.challengedAt=null;main.lastFastAt=t;}
  }
  if(main&&peer&&dominantActive&&leader.id===peer.id&&leaderRate>=slowBps)main.challengedAt=null;
  const peerGrowing=!!peer&&((rates?.get(peer.id)??0)>0||(p.state==='DOWNLOAD'&&leader?.id===peer.id&&p.main_delta_bytes>0));
  if(main&&peer&&!peerGrowing&&main.challengedAt===null&&targets.some(r=>{
    if(r.id===peer.id||r.started<peer.started||state.roles?.sides?.[fingerprint(r)]?.[main.id])return false;
    if(!vidhub)return main.lastFastAt===null||r.started>main.lastFastAt;
    const growing=(rates?.get(r.id)??0)>0||p.state==='DOWNLOAD'&&leader?.id===r.id&&p.main_delta_bytes>0;
    return p.reliable_read&&growing&&t-r.started<VIDHUB_NEW_FLOW_SECONDS&&
      smallChallenger(r,peer,slowBps*VIDHUB_SMALL_VOLUME_SECONDS);
  }))main.challengedAt=t;
  if(vidhub){delete state.shortRamp;return;}
  const ramp=state.shortRamp;
  if(ramp&&(!sole||fingerprint(sole)!==ramp.id||!p.reliable_read||
    !['SETTLING','DOWNLOAD'].includes(p.state)||t-ramp.at>=SHORT_RAMP_SECONDS))delete state.shortRamp;
  if(sole&&fastShortRamp(f,sole,slowBps))
    state.shortRamp={id:fingerprint(sole),at:t,rate:p.short_rate_Bps,settled:false};
  else if(state.shortRamp&&p.state==='SETTLING')state.shortRamp.settled=true;
}

function fastShortRamp(f,row,slowBps){
  const p=f.point,age=f.time_s-row.started;
  return age>=0&&age<8&&p.reliable_read&&p.state==='DOWNLOAD'&&f.unique_main&&
    p.main_delta_bytes>0&&p.phase_rate_Bps>0&&p.phase_rate_Bps<slowBps&&p.short_rate_Bps>=2*slowBps;
}

function appleHistoryHold(f,row,s,slowBps,rates){
  const t=f.time_s;
  const vidhub=f.playbackPolicy==='mature-download';
  if(f.targets.length===1){
    const ramp=!vidhub&&s.shortRamp;
    if(ramp?.id===fingerprint(row)&&ramp.settled&&t-ramp.at<SHORT_RAMP_SECONDS)
      return {row:null,reason:'recent_short_ramp_confirmation',observation:{
        anchorS:ramp.at,untilS:ramp.at+SHORT_RAMP_SECONDS,shortRateBps:ramp.rate}};
    return null;
  }
  const main=s.establishedMain;
  const peer=main&&f.targets.find(r=>fingerprint(r)===main.id);
  const smallVolume=slowBps*(vidhub?VIDHUB_SMALL_VOLUME_SECONDS:SMALL_VOLUME_SECONDS);
  if(!peer||row.id===peer.id||main.challengedAt===null||row.started<peer.started||
    (!vidhub&&main.lastFastAt!==null&&row.started<=main.lastFastAt)||!rates||(rates.get(peer.id)??0)>0||
    !smallChallenger(row,peer,smallVolume))return null;
  const untilS=Math.min(main.challengedAt+MAX_CONTEST_SECONDS,row.started+(vidhub?VIDHUB_NEW_FLOW_SECONDS:NEW_FLOW_SECONDS));
  if(t>=untilS)return null;
  return {row:null,reason:'paused_main_takeover_confirmation',observation:{
    peerId:peer.id,peerBytes:peer.inBytes,anchorS:main.challengedAt,untilS,takeoverBytes:smallVolume}};
}

function streak(previous,id,t){
  return previous?.id===id?previous:{id,since:t};
}

function prunePairs(sides,keep){
  for(const [id,peers] of Object.entries(sides)){
    for(const peer of Object.keys(peers))if(!keep(peer))delete peers[peer];
    if(!keep(id)||!Object.keys(peers).length)delete sides[id];
  }
}

// Restart rate confirmation while retaining only pairs whose two identities survive.
function retainPlaybackPairs(state,roles,keep){
  delete state.roles;
  if(!roles)return;
  prunePairs(roles.sides,keep);
  if(Object.keys(roles.sides).length)state.roles={sides:roles.sides,lead:null};
}

// Only fingerprints observed together can form a pair. Keep that relationship
// through quiet windows. A different connection with the same numeric ID starts fresh.
function observeDominance(f,rates,state,slowBps){
  const {point:p,targets,time_s:t}=f;
  if(targets.length<2){delete state.roles;return;}
  const roles=state.roles??{sides:{},lead:null};
  state.roles=roles;
  const present=new Map(targets.map(r=>[fingerprint(r),r]));
  prunePairs(roles.sides,id=>present.has(id));
  const leader=p.reliable_read&&p.state==='DOWNLOAD'&&f.unique_main&&rates&&targets.find(r=>r.id===p.main_id);
  if(!leader){roles.lead=null;return;}
  const id=fingerprint(leader),rate=rates.get(leader.id)??0;
  // Require at least 75% of the endpoint's bytes throughout the confirmation.
  if(rate<=0||rate<p.phase_rate_Bps*.75){roles.lead=null;return;}
  const peers=roles.sides[id];
  // A still-slow takeover can also prove itself by overtaking the former
  // main's cumulative bytes while sustaining the required share.
  const stillSecondary=peers&&Object.entries(peers).some(([peer,evidence])=>
    leader.inBytes<present.get(peer).inBytes&&rate<Math.max(slowBps/2,2*evidence.rate));
  if(stillSecondary){
    roles.lead=null;
  }else{
    roles.lead=streak(roles.lead,id,t);
    if(peers&&t-roles.lead.since>=LEAD_SECONDS)delete roles.sides[id];
  }
  if(rate<slowBps*2||leader.inBytes<slowBps*5||p.main_delta_bytes<=0)return;
  for(const row of targets){
    if(row.id===leader.id||leader.inBytes<row.inBytes*8)continue;
    const key=fingerprint(row),own=rates.get(row.id)??0;
    if(own<=0||own>slowBps/2||rate<8*own||state.fastHistory?.[key]>=t-FAST_HISTORY_SECONDS)continue;
    const paired=roles.sides[key]??(roles.sides[key]={});
    // Retain the largest co-observed side rate for this pair. A quiet tick
    // during the next burst cannot make its usual throughput look like a takeover.
    paired[id]={peerId:leader.id,at:t,rate:Math.max(paired[id]?.rate??0,own)};
  }
}

function observePlayback(f,rates,state,slowBps){
  if(f.playbackPolicy==='dominant-download'||f.playbackPolicy==='mature-download'){
    observeAppleHistory(f,rates,state,slowBps);
    observeDominance(f,rates,state,slowBps);
  }
  else{delete state.roles;delete state.establishedMain;delete state.shortRamp;}
  const p=f.point,t=f.time_s;
  const row=f.playbackPolicy==='mature-download'&&f.targets.length===1?f.targets[0]:null;
  const id=row&&fingerprint(row);
  const lowAge=p.low_since_s==null?null:p.elapsed_s-p.low_since_s;
  if(row&&p.reliable_read&&lowAge!==null&&lowAge>=0&&lowAge<MATURE_DIP_SECONDS){
    const since=t-lowAge,fast=state.fast,age=t-row.started;
    const same=state.matureDip?.id===id&&Math.abs(state.matureDip.since-since)<1e-6;
    if(!same){
      delete state.matureDip;
      if(p.state==='DOWNLOAD'&&age>=20&&row.inBytes/age>=slowBps&&fast?.id===id&&
        t>=fast.at&&t-fast.at<=RECENT_FAST_SECONDS)state.matureDip={id,since};
    }
  }else delete state.matureDip;
  if(row&&p.reliable_read&&p.state==='DOWNLOAD'&&
    Number.isFinite(p.phase_rate_Bps)&&Number.isFinite(p.short_rate_Bps)&&
    p.phase_rate_Bps<slowBps/2&&p.short_rate_Bps<slowBps/2){
    state.deep=streak(state.deep,id,t);
  }else delete state.deep;
}

function playbackHold(f,row,s,slowBps,rates){
  const t=f.time_s,id=fingerprint(row);
  const apple=f.playbackPolicy==='dominant-download',vidhub=f.playbackPolicy==='mature-download';
  if((apple||vidhub)&&f.targets.length>1){
    const peers=s.roles?.sides?.[id],lead=s.roles?.lead;
    if(peers){
      const latest=Object.values(peers).reduce((a,b)=>a.at>=b.at?a:b);
      return {row:null,reason:'observed_secondary_download',
        observation:{peerId:latest.peerId,anchorS:latest.at,sideRateBps:latest.rate,peerCount:Object.keys(peers).length}};
    }
    if((lead?.id!==id||t-lead.since<LEAD_SECONDS)&&
      (apple||!rates||[...rates].some(([cid,rate])=>cid!==row.id&&rate>0)))
      return {row:null,reason:'awaiting_dominant_download'};
    return appleHistoryHold(f,row,s,slowBps,rates);
  }
  if(apple)return appleHistoryHold(f,row,s,slowBps,rates);
  if(!vidhub||f.targets.length!==1)return null;
  if(s.matureDip?.id!==id||s.deep?.id===id&&t-s.deep.since>=DEEP_SECONDS)return null;
  const anchorS=s.matureDip.since;
  if(t-anchorS>=MATURE_DIP_SECONDS)return null;
  return {row:null,reason:'mature_download_dip',observation:{anchorS,untilS:anchorS+MATURE_DIP_SECONDS}};
}
module.exports={observeAppleHistory,appleHistoryHold,retainPlaybackPairs,observePlayback,playbackHold,LEAD_SECONDS,MATURE_DIP_SECONDS,DEEP_SECONDS,FAST_HISTORY_SECONDS,RECENT_FAST_SECONDS};

};
__factories["src/policy/decision-evidence"]=function(module,exports,require){
'use strict';
// Read-only snapshot of already evaluated gates. Never calls consider/ingest,
// changes policy state, or interprets a rising curve as a new veto.
const {DEFAULTS}=require('./recovery-review-policy');
const fp=r=>`${r.id}/${r.started}/${r.engine}`;
const remaining=(end,t)=>end===null?0:Math.max(0,end-t);
function explain(pipeline,f,d,first=null){
 const p=f.point,g=pipeline.gate,s=pipeline.review?.s??null;
 const main=d.row??f.targets.find(r=>r.id===p.main_id)??null;
 const sameFast=!!(main&&s?.fast&&s.fast.id===fp(main));
 const lowAge=p.low_since_s===null?null:p.elapsed_s-p.low_since_s;
 const recentFast=sameFast&&f.time_s-s.fast.at<=DEFAULTS.fast_memory_s;
 const replacement=pipeline.replacement;
 return {version:1,...(f.targetId?{targetId:f.targetId,slowBps:pipeline.slowBps}:{}),...(f.playbackPolicy?{playbackPolicy:f.playbackPolicy}:{}),stage:first?'action_revalidation':'gate_evaluation',frameTimeS:f.time_s,receivedMs:f.received_ms,
  finalReason:d.reason,path:d.reason==='post_retry_slow_trickle'?'post_retry_slow_trickle':d.reason==='stalled_own_successor'?'own_stalled_successor':'productive_download',
  ...((f.playbackPolicy==='dominant-download'||f.playbackPolicy==='mature-download')&&main&&s?.roles?.lead?.id===fp(main)?
    {dominantDownload:{id:main.id,sinceS:s.roles.lead.since,observedSeconds:f.time_s-s.roles.lead.since}}:{}),
  ...(s?.establishedMain?{establishedMain:{id:Number(s.establishedMain.id.split('/')[0]),
    lastFastAtS:s.establishedMain.lastFastAt,challengedAtS:s.establishedMain.challengedAt}}:{}),
  ...(s?.trickle?{trickle:{...s.trickle}}:{}),
  ...(f.trickleAbort?{trickleAbort:f.trickleAbort}:{}),
  ...(d.observation?{observation:{...d.observation}}:{}),
  ...(f.sampling?{sampling:{...f.sampling}}:{}),
  read:{durationMs:f.read_ms,reliable:p.reliable_read,uniqueMain:f.unique_main},
  core:{reason:p.decision_reason,elapsedS:p.elapsed_s,lowAgeS:lowAge,recoveryUsed:p.recovery_used,
   holdUntilElapsedS:p.hold_until_s,holdRemainingS:remaining(p.hold_until_s,p.elapsed_s)},
  executor:{episode:g.episode,recoveryUsed:g.recoveryUsed,holdUntilTimeS:g.holdUntil,
   holdRemainingS:remaining(g.holdUntil,f.time_s)},
  recovery:s?{lastFastTimeS:s.fast?.at??null,lastFastSameConnection:sameFast,
   recentFastWithinMemory:recentFast,dipRequiredS:DEFAULTS.dip_s,
   dipRemainingS:recentFast&&lowAge!==null?Math.max(0,DEFAULTS.dip_s-lowAge):0,
   entryAtS:s.entryAt,entryRemainingS:remaining(s.entryAt===null?null:s.entryAt+4,f.time_s),
   ownActionAtS:s.actionAt,quietAtS:s.quietAt,started:s.started,resumed:s.resumed,
   disarmed:s.disarmed,rescuesUsed:s.rescues,progressSeconds:s.progressSeconds,progressBytes:s.progressBytes}:null,
  replacement:replacement?{absentReads:replacement.absent,allowedForSelected:main?replacement.allows(main):null,
   requiredForProductiveDownload:false}:null,
  revalidation:first?{firstReceivedMs:first.receivedMs,firstReason:first.reason,
   intervalMs:f.received_ms-first.receivedMs,sameIdentity:!!main&&fp(main)===fp(first.row),
   addedBytes:main?main.inBytes-first.row.inBytes:null,
   ...(first.reason==='post_retry_slow_trickle'&&s?.trickle?{endpointAddedBytes:s.trickle.total-(first.trickleTotal??0)}:{})}:null};
}
module.exports={explain};

};
__factories["src/policy/wait-sampling"]=function(module,exports,require){
'use strict';
// Continuous runtime only. Dwell is ephemeral; a lost WAIT and its one-shot
// measurement bound are durable. This is not a player buffer-watermark signal.
const FAST=100,WAIT=250,ABSENT=2500,DWELL=400;
const CRUISE_DWELL=400,ABSENT_DWELL=5000;
const fp=r=>`${r.id}/${r.started}/${r.engine}`;
function multiId(targets){
  const raw=targets.map(fp).sort().join(',');
  if(raw.length<150)return raw;
  let h1=2166136261,h2=0x9e3779b1;
  for(let i=0;i<raw.length;i++){
    const c=raw.charCodeAt(i);
    h1=Math.imul(h1^c,16777619);
    h2=Math.imul(h2^(c+i),2246822519);
  }
  return `multi:${targets.length}:${(h1>>>0).toString(16).padStart(8,'0')}-${(h2>>>0).toString(16).padStart(8,'0')}`;
}
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const fresh=()=>({version:1,intent:null,identity:null,growthUpperMs:null,newSeenMs:null,newSeenKey:null,
  guardStartMs:null,guardUntilMs:null});
class WaitSampling {
  constructor(saved=null){this.s=saved?WaitSampling.validate(saved):fresh();this.resetCadence(false);}
  static validate(s){
    if(!s||Object.keys(s).sort().join()!==Object.keys(fresh()).sort().join()||s.version!==1||
      ![null,'waiting','uncertain'].includes(s.intent)||
      !(s.identity===null||typeof s.identity==='string'&&s.identity.length<150)||
      !(s.newSeenKey===null||typeof s.newSeenKey==='string'&&s.newSeenKey.length<150)||
      ((s.newSeenMs===null)!==(s.newSeenKey===null))||
      !['growthUpperMs','newSeenMs','guardStartMs','guardUntilMs'].every(k=>s[k]===null||finite(s[k])&&s[k]>=0)||
      ((s.guardStartMs===null)!==(s.guardUntilMs===null))||
      (s.guardStartMs!==null&&Math.abs(s.guardUntilMs-s.guardStartMs-4000)>1e-5)||
      (s.intent===null&&(s.identity!==null||s.growthUpperMs!==null||s.newSeenMs!==null||s.newSeenKey!==null))||
      (s.intent!==null&&s.identity===null))throw Error('invalid_wait_sampling');
    return {...s};
  }
  resetCadence(markLost=true){
    this.previous=null;this.previousRows=null;this.stableSince=null;this.cruiseSince=null;this.lastTargetAt=null;this.fastReads=0;this.periodMs=FAST;this.coarseRead=false;this.wasWaiting=false;this.unchanged=false;
    // A handoff must not forget a coarse interval that might contain growth.
    if(markLost&&this.s.intent!==null)this.s.intent='uncertain';
  }
  seedLastTarget(ms){this.lastTargetAt=finite(ms)&&ms>=0?ms:null;}
  lost(){if(this.s.intent!==null)this.s.intent='uncertain';this.s.newSeenMs=null;this.s.newSeenKey=null;
    this.previousRows=null;this.stableSince=null;this.cruiseSince=null;this.fastReads=0;this.periodMs=FAST;this.wasWaiting=false;}
  afterAction(){this.s=fresh();this.resetCadence();}
  get coarseWait(){return this.periodMs===WAIT&&this.s.intent==='waiting';}
  ingest(f){
    const s=this.s,t=f.time_s*1000,row=f.targets.length===1?f.targets[0]:null,old=this.previous;
    const oldRows=this.previousRows;
    const curRows=new Map(f.targets.map(r=>[fp(r),r.inBytes]));
    const same=!!(row&&old&&old.key===fp(row));
    const contiguous=f.read_ms<=250&&old&&old.readMs<=250&&t>old.time&&t-old.time<=500+1e-6&&
      (!same||row.inBytes>=old.bytes);
    const reliable=f.point.reliable_read===true&&contiguous&&same;
    const multiContiguous=f.targets.length>1&&f.read_ms<=250&&oldRows&&oldRows.readMs<=250&&
      t>oldRows.time&&t-oldRows.time<=500+1e-6&&
      f.targets.every(r=>!oldRows.map.has(fp(r))||r.inBytes>=oldRows.map.get(fp(r)));
    const multiSameSet=multiContiguous&&f.targets.length===oldRows.map.size&&
      f.targets.every(r=>oldRows.map.has(fp(r)));
    const multiUnchanged=f.point.reliable_read===true&&multiSameSet&&
      f.targets.every(r=>r.inBytes===oldRows.map.get(fp(r)));
    const multiGrowing=f.point.reliable_read===true&&multiSameSet&&
      f.targets.some(r=>r.inBytes>oldRows.map.get(fp(r)));
    this.unchanged=!!((reliable&&row.inBytes===old.bytes)||multiUnchanged);
    this.coarseRead=this.periodMs===WAIT;
    this.wasWaiting=this.coarseWait;
    if(this.periodMs===FAST)this.fastReads++;
    if(s.intent!==null){
      if(f.targets.length>1){
        if(!multiSameSet||f.point.reliable_read!==true){
          s.intent='uncertain';s.newSeenMs=null;s.newSeenKey=null;
        }else if(multiGrowing&&s.growthUpperMs===null){s.growthUpperMs=f.received_ms;}
      }else if(!reliable){
        s.intent='uncertain';
        // New identities retain their first-observed natural startup origin.
        // Do not move it forward on each baseline/read or on continuous churn.
        if(!contiguous||!row||(s.newSeenKey!==null&&fp(row)!==s.newSeenKey)){s.newSeenMs=null;s.newSeenKey=null;}
        if(row&&fp(row)!==s.identity&&(!old||fp(row)!==old.key)&&s.newSeenMs===null&&f.read_ms<=250){
          s.newSeenMs=t;s.newSeenKey=fp(row);
        }
      }else if(row.inBytes>old.bytes&&s.growthUpperMs===null){s.growthUpperMs=f.received_ms;}
      const p=f.point,substantial=p.reliable_read===true&&f.read_ms<=250&&p.state==='DOWNLOAD'&&
        p.protected===false&&f.unique_main===true&&p.main_delta_bytes>0&&p.main_delta_bytes>=p.current_growth_floor_bytes;
      if(substantial){
        const start=s.newSeenMs??(s.intent==='uncertain'?f.received_ms:s.growthUpperMs??f.received_ms);
        s.guardStartMs=start;s.guardUntilMs=start+4000;
        s.intent=null;s.identity=null;s.growthUpperMs=null;s.newSeenMs=null;s.newSeenKey=null;
      }
    }
    if(f.targets.length>0)this.lastTargetAt=t;
    else if(this.lastTargetAt!==null&&t-this.lastTargetAt>=ABSENT_DWELL-1e-6)this.lastTargetAt=null;
    this.previous=row?{key:fp(row),bytes:row.inBytes,time:t,readMs:f.read_ms}:null;
    this.previousRows=f.targets.length?{map:curRows,time:t,readMs:f.read_ms}:null;
    return this.view(f);
  }
  view(f){return {periodMs:this.periodMs,coarseRead:!!this.coarseRead,fromWait:!!this.wasWaiting,intent:this.s.intent,
    guardStartMs:this.s.guardStartMs,guardUntilMs:this.s.guardUntilMs,
    remainingMs:this.s.guardUntilMs===null?0:Math.max(0,this.s.guardUntilMs-f.time_s*1000)};}
  startupGuardReason(timeS){
    if(this.s.intent!==null)return 'sampling_wait_resume_unresolved';
    if(this.s.guardUntilMs!==null&&timeS*1000<this.s.guardUntilMs)return 'sampling_resume_startup';
    return null;
  }
  filter(f,d){
    if(!d.row)return d;
    const reason=this.startupGuardReason(f.time_s);
    if(reason)return {row:null,reason};
    if(this.coarseRead)return {row:null,reason:'sampling_requires_fast_recheck'};
    return d;
  }
  next(f,pipeline,pending){
    this.confirmedQuiet=false;
    const s=this.s,r=pipeline.review?.s,p=f.point;
    const ownPending=r&&r.actionAt!==null&&!r.resumed&&!r.disarmed;
    const entryPending=r&&r.entryAt!=null&&f.time_s-r.entryAt<4;
    const waitId=f.targets.length===1?fp(f.targets[0]):f.targets.length>1?multiId(f.targets):null;
    const safe=this.unchanged&&waitId!==null&&waitId.length<150&&p.state==='WAIT'&&p.protected===false&&
      f.startup.waiting&&!f.startup.awaiting_own_successor&&
      f.rearm.window_remaining_s===0&&!ownPending&&!entryPending&&!pending&&
      (s.guardUntilMs===null||f.time_s*1000>=s.guardUntilMs);
    if(safe){
      this.cruiseSince=null;
      if(this.stableSince===null)this.stableSince=f.time_s*1000;
      if(f.time_s*1000-this.stableSince>=DWELL-1e-6){
        // Reliable quiet re-established: an isolated pulse cannot consume a
        // later download's origin. Only renewed confirmed WAIT rearms this.
        s.intent='waiting';s.identity=waitId;s.growthUpperMs=null;s.newSeenMs=null;s.newSeenKey=null;
        this.confirmedQuiet=true;
        this.periodMs=WAIT;return WAIT;
      }
    }else this.stableSince=null;
    // Safe 4 Hz cruise during sustained healthy download (>=1.75x slowBps, short >=1.5x) or
    // the mid-portion of a fixed rearm guard (>1.5s remaining). Never sets WAIT intent.
    const slowBps=pipeline.slowBps??2000000;
    const highSpeed=f.targets.length>=1&&p.state==='DOWNLOAD'&&p.protected===false&&p.reliable_read===true&&
      finite(p.phase_rate_Bps)&&p.phase_rate_Bps>=slowBps*1.75&&
      (p.short_rate_Bps===null||p.short_rate_Bps===undefined||(finite(p.short_rate_Bps)&&p.short_rate_Bps>=slowBps*1.5))&&
      !ownPending&&!pending&&s.intent===null;
    if(highSpeed){
      if(this.cruiseSince===null)this.cruiseSince=f.time_s*1000;
      if(f.time_s*1000-this.cruiseSince>=CRUISE_DWELL-1e-6){this.periodMs=WAIT;return WAIT;}
    }else this.cruiseSince=null;
    const earlyGuard=this.fastReads>=2&&f.targets.length>=1&&p.state==='DOWNLOAD'&&p.protected===false&&p.reliable_read===true&&
      !ownPending&&!pending&&s.intent===null&&
      f.rearm.window_remaining_s>1.5&&f.rearm.window_remaining_s<4.6;
    if(earlyGuard){this.periodMs=WAIT;return WAIT;}
    if(!f.targets.length){
      if(f.rearm.window_remaining_s>0){this.periodMs=FAST;return FAST;}
      if(this.lastTargetAt!==null&&f.time_s*1000-this.lastTargetAt<ABSENT_DWELL-1e-6){this.periodMs=WAIT;return WAIT;}
      this.periodMs=ABSENT;return ABSENT;
    }
    this.periodMs=FAST;return FAST;
  }
}
module.exports={WaitSampling,FAST,WAIT,ABSENT,DWELL};

};
__factories["src/pipeline"]=function(module,exports,require){
'use strict';
// Pure TV decision pipeline. The executed historical modules remain unchanged.
const {Detector}=require('./core/detector');
const {create}=require('./core/adapter');
const {RetryRearm}=require('./policy/retry-rearm-policy');
const {DownloadStartup}=require('./policy/download-startup-policy');
const {RecoveryReview}=require('./policy/recovery-review-policy');
const {retainPlaybackPairs}=require('./policy/playback-policy');
const {WaitSampling,ABSENT}=require('./policy/wait-sampling');
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const POLICY=Object.freeze({startup_s:4,near_zero_Bps:40960,quiet_window_s:.4,quiet_confirm_s:.6});
function fingerprint(r){
  if(!r||!integer(r.id)||!integer(r.inBytes)||!finite(r.started)||r.started<=0||!integer(r.engine))
    throw Error('invalid_connection_identity');
  return `${r.id}/${r.started}/${r.engine}`;
}
function uniqueMain(d,p){
  if(p.main_id==null||!d.s.rows.length||d.s.phaseAnchor===null)return false;
  if(typeof d.lastUniqueMain==='boolean')return d.lastUniqueMain;
  const rows=d.s.rows,now=rows.at(-1).time;let j=rows.length-1,a=0;
  while(j>0&&rows[j].time>now-d.p.speed_window_s)j--;
  while(a<rows.length-1&&rows[a].index<d.s.phaseAnchor)a++;
  j=Math.max(j,a);const present=new Set(d.s.previous.map(r=>r[0])),totals=new Map();
  for(const r of rows.slice(j+1))for(const [id,delta] of r.changes)
    if(present.has(id))totals.set(id,(totals.get(id)||0)+delta);
  const v=[...totals].sort((a,b)=>b[1]-a[1]);
  return v.length>0&&v[0][0]===p.main_id&&v[0][1]>0&&(v.length===1||v[0][1]>v[1][1]);
}
const MAX_RECOVERY_HOLD_S=1.4;
class MeasurementGate{
  constructor(slowBps=2000000,continuous=false){this.slowBps=slowBps;this.continuous=continuous;this.reset();}
  reset(){this.episode=null;this.recoveryUsed=false;this.holdUntil=null;this.holdStart=null;}
  consider(f,guardsClear=true,allowJitter=false){
    const p=f.point;
    if(['WAIT','UNCERTAIN'].includes(p.state)||p.protected||p.phase_rate_Bps>=this.slowBps)this.reset();
    const jitterOk=allowJitter&&this.continuous&&['productive_low_speed_candidate','already_recorded_this_episode','current_growth_not_substantial'].includes(p.decision_reason)&&
      p.recently_productive===true&&finite(p.short_rate_Bps)&&p.short_rate_Bps>=POLICY.near_zero_Bps;
    const growthOk=finite(p.main_delta_bytes)&&finite(p.current_growth_floor_bytes)&&
      (p.main_delta_bytes>0&&p.main_delta_bytes>=p.current_growth_floor_bytes);
    const reasonOk=['productive_low_speed_candidate','already_recorded_this_episode'].includes(p.decision_reason)||jitterOk;
    if(p.state!=='DOWNLOAD'||p.protected!==false||p.reliable_read!==true||f.unique_main!==true||
      !finite(p.phase_rate_Bps)||!(p.phase_rate_Bps>0&&p.phase_rate_Bps<this.slowBps)||
      p.low_since_s==null||p.elapsed_s-p.low_since_s<.4||
      (p.hold_until_s!=null&&p.elapsed_s<p.hold_until_s)||
      (!growthOk&&!jitterOk)||!reasonOk)
      return {row:null,reason:'fresh_main_not_eligible'};
    const rows=f.targets.filter(r=>r.id===p.main_id);
    if(rows.length!==1)return {row:null,reason:'main_not_unique_in_response'};
    const row=rows[0],ep=fingerprint(row)+'/'+p.low_since_s;
    if(ep!==this.episode){this.reset();this.episode=ep;}
    if(!this.continuous&&p.recovery_used)this.recoveryUsed=true;
    if(this.continuous&&!guardsClear)return {row,reason:'eligible_fresh_measurement'};
    if(this.continuous&&finite(p.short_rate_Bps)&&p.short_rate_Bps>=this.slowBps){
      if(!this.recoveryUsed){
        this.recoveryUsed=true;this.holdStart=f.time_s;this.holdUntil=f.time_s+.4;
        return {row:null,reason:'start_executor_recovery_observation'};
      }
      const cap=(this.holdStart??f.time_s)+MAX_RECOVERY_HOLD_S;
      if(f.time_s<cap){
        this.holdUntil=Math.min(cap,f.time_s+.4);
        return {row:null,reason:'bounded_executor_recovery_observation'};
      }
    }
    if(this.holdUntil!==null&&f.time_s<this.holdUntil)return {row:null,reason:'bounded_executor_recovery_observation'};
    if(!this.recoveryUsed&&p.short_rate_Bps>=this.slowBps){
      this.recoveryUsed=true;this.holdStart=f.time_s;this.holdUntil=f.time_s+.4;
      return {row:null,reason:'start_executor_recovery_observation'};
    }
    return {row,reason:'eligible_fresh_measurement'};
  }
}
class Replacement{
  constructor(action){
    this.old=fingerprint(action.connection);this.known=new Set(action.pre_action_targets.map(fingerprint));
    this.previous=null;this.absent=0;this.growing=new Set();
  }
  observe(f){
    const current=new Map(f.targets.map(r=>[fingerprint(r),r.inBytes]));
    let valid=f.point.reliable_read===true&&f.read_ms<=250;
    if(this.previous){
      const before=new Map(this.previous.targets.map(r=>[fingerprint(r),r.inBytes]));
      const span=f.time_s-this.previous.time_s;
      valid=valid&&span>0&&span<=.5&&this.previous.read_ms<=250&&
        [...current].every(([k,v])=>!before.has(k)||v>=before.get(k));
      if(valid)for(const [k,v] of current)
        if(before.has(k)&&!this.known.has(k)&&v>before.get(k))this.growing.add(k);
    }
    this.absent=valid&&!current.has(this.old)?Math.min(2,this.absent+1):0;this.previous=f;
  }
  allows(row){const fp=fingerprint(row);return this.absent>=2&&!this.known.has(fp)&&this.growing.has(fp);}
}
class Pipeline{
  enableWaitSampling(saved=null){
    if(!this.continuous)throw Error('wait_sampling_requires_continuous');
    this.sampling=new WaitSampling(saved);
  }
  constructor(profile=null,scope=null,slowBps=2000000){
    if(!Number.isSafeInteger(slowBps)||slowBps<=POLICY.near_zero_Bps||slowBps>1e9)throw Error('invalid_speed_threshold');
    this.scope=scope;this.slowBps=slowBps;
    if(profile!==null&&!['long-v1','continuous-v1'].includes(profile))throw Error('invalid_pipeline_profile');
    this.continuous=profile==='continuous-v1';
    this.review=profile!==null?new RecoveryReview(slowBps,this.continuous):null;
    const fields=Object.fromEntries(['id','inBytes','local','deviceName','completed','failed'].map(k=>[k,[k]]));
    fields.url=['URL'];this.adapt=create({verified:true,rowsPath:['requests'],fields},scope);
    this.detector=new Detector({slow_Bps:slowBps},scope);this.detector.protect();this.gate=new MeasurementGate(slowBps,this.continuous);
    this.own=new RetryRearm({observation_s:5});this.startup=new DownloadStartup(POLICY);
    this.replacement=null;this.seen=new Map();this.lastTime=null;
  }
  ingest(payload,beginMs,endMs,expectedEngine,playbackPolicy){
    if(!finite(beginMs)||!finite(endMs)||endMs<beginMs)throw Error('invalid_read_clock');
    const time_s=(beginMs+endMs)/2000,read_ms=endMs-beginMs;
    if(this.lastTime!==null&&time_s<=this.lastTime)throw Error('non_increasing_clock');
    const mapped=this.adapt(payload),targets=mapped.map(r=>{
      const matches=payload.requests.filter(x=>x.id===r.id);
      if(matches.length!==1)throw Error('ambiguous_identity');
      const raw=matches[0],row={id:r.id,inBytes:r.inBytes,started:raw.startDate,engine:raw.engineIdentifier};
      fingerprint(row);
      if(expectedEngine!==undefined&&row.engine!==expectedEngine)throw Error('engine_changed');
      return row;
    });
    const changes=targets.filter(r=>this.seen.has(r.id)&&this.seen.get(r.id)!==fingerprint(r))
      .map(r=>({id:r.id,previous:this.seen.get(r.id),current:fingerprint(r)}));
    const lostCoarseWait=changes.length>0&&this.sampling?.coarseWait;
    if(changes.length){
      if(!this.continuous)throw Error('reused_connection_identity');
      this.rebaselineIdentity(endMs,targets);
    }
    for(const row of targets){
      this.seen.set(row.id,fingerprint(row));
      if(!this.continuous&&this.seen.size>(this.review?1024:256))throw Error('identity_history_capacity');
    }
    this.lastTime=time_s;this.playbackPolicy=playbackPolicy;
    const point=this.detector.ingest({time_s,read_ms,targets:mapped});
    if(point.needs_baseline)throw Error('invalid_core_sample');
    const frame={time_s,read_ms,received_ms:endMs,point,targets,...(playbackPolicy?{playbackPolicy}:{}),unique_main:uniqueMain(this.detector,point),
      ...(changes.length?{identityRebaseline:{changes}}:{})};
    frame.rearm=this.own.ingest(frame);frame.startup=this.startup.ingest(frame);
    const previous=this.replacement?.previous;
    if(this.replacement){
      this.replacement.observe(frame);
      if(this.review){const present=new Set(targets.map(fingerprint));
        this.replacement.growing=new Set([...this.replacement.growing].filter(k=>present.has(k)));}
    }
    const emptyGapS=this.sampling?(this.sampling.periodMs===ABSENT||this.sampling.fastReads===0?ABSENT/1000+.5:1.5):1.5;
    if(this.review)this.review.ingest(frame,this.continuous?this.detector.lastConnRates:null,emptyGapS,previous);
    if(this.continuous&&this.seen.size>1024)this.trimSeen(targets);
    if(this.sampling){
      frame.sampling=this.sampling.ingest(frame);
      // Identity rebaseline discarded the old sampler before this frame was measured.
      if(lostCoarseWait)frame.sampling.fromWait=true;
    }
    return frame;
  }
  clearAbsence(){this.review?.clearAbsence();}
  trimSeen(targets){
    const r=this.review.s,keep=new Set(targets.map(fingerprint));
    for(const track of [r.establishedMain,r.shortRamp,r.deep,r.matureDip,r.roles?.lead,r.trickle]){
      if(track?.id)keep.add(track.id);
    }
    for(const [side,peers] of Object.entries(r.roles?.sides??{})){
      keep.add(side);for(const peer of Object.keys(peers))keep.add(peer);
    }
    for(const candidate of Object.keys(r.trickle?.cand??{}))keep.add(candidate);
    for(const [id,fp] of this.seen){
      if(!keep.has(fp))this.seen.delete(id);
      if(this.seen.size===1024)return;
    }
    throw Error('identity_history_capacity');
  }
  rebaselineIdentity(nowMs,targets){
    // No old rate/startup/replacement evidence may cross a changed identity.
    // Preserve cumulative bytes and own-action clocks, including the 5 s gate.
    const p=new Pipeline('continuous-v1',this.scope,this.slowBps);
    p.explicitScope=this.explicitScope;p.detector.s.total=this.detector.s.total;
    Object.assign(p.own,this.own);
    if(this.sampling)p.enableWaitSampling();
    const pending=this.own.actionAt!==null&&nowMs/1000-this.own.actionAt<5;
    p.review.s={...this.review.s,disarmed:'successor_lost_or_ambiguous',successor:null,previous:null,
      quietAt:null,fast:null,hadTarget:pending,emptyAt:null,emptyLast:null,entryAt:null};
    delete p.review.s.postActionSeen;delete p.review.s.siblingFast;delete p.review.s.fastHistory;
    delete p.review.s.deep;delete p.review.s.matureDip;
    delete p.review.s.shortRamp;
    if(!p.review.s.trickle?.used)delete p.review.s.trickle;
    const live=new Set(targets.map(fingerprint));
    if(!live.has(p.review.s.establishedMain?.id))delete p.review.s.establishedMain;
    retainPlaybackPairs(p.review.s,this.review.s.roles,id=>live.has(id));
    // Baseline replacement may happen in active download, without a preceding
    // WAIT episode. Explicitly arm the natural window from this observation;
    // the ordinary wait-resume policy alone cannot cover that case.
    p.startup.start=nowMs/1000;p.startup.end=p.startup.start+POLICY.startup_s;
    p.startup.source='new_connection_first_seen';p.startup.episode=1;
    // The own-action gate remains independent and retains its original time.
    Object.assign(this,p);
  }
  consider(frame,allowJitter=false){
    const d=this.considerMeasurement(frame,allowJitter);
    if(d.reason==='post_retry_slow_trickle')return d;
    return this.sampling?this.sampling.filter(frame,d):d;
  }
  considerMeasurement(frame,allowJitter=false){
    const rescue=this.review?.consider(frame);
    if(rescue?.row)return rescue;
    // The entry and sampling filters run after measurement. Preserve the
    // executor's recovery observation while either still protects startup.
    const guardsClear=!this.continuous||(frame.rearm.retry_allowed&&frame.startup.startup_permits_retry&&
      !this.review.entryStartupActive(frame.time_s)&&!this.sampling?.startupGuardReason(frame.time_s));
    const decision=this.gate.consider(frame,guardsClear,allowJitter);
    if(!decision.row)return rescue||decision;
    if(!frame.rearm.retry_allowed)return {row:null,reason:frame.rearm.reason};
    if(!frame.startup.startup_permits_retry)return {row:null,reason:frame.startup.reason};
    // Productive downloads qualify on their own fresh evidence. A peer that
    // existed before our action can become the main download; lineage is only
    // for successor attribution and the separate, tightly bounded stall rescue.
    return this.review?this.review.filter(frame,decision,this.detector.lastConnRates):decision;
  }
  revalidate(first,last,nowMs){
    const d=this.consider(last,false);
    const dt=(last.received_ms-first.receivedMs)/1000;
    const nowValid=finite(nowMs)&&nowMs-last.received_ms>=0&&nowMs-last.received_ms<=250;
    if(first.reason==='post_retry_slow_trickle'||d.reason==='post_retry_slow_trickle'){
      const dtMs=last.received_ms-first.receivedMs,tr=this.review?.s.trickle;
      if(!d.row||first.reason!==d.reason||fingerprint(first.row)!==fingerprint(d.row)||
        !(dtMs>0&&dtMs<=500)||!last.point.reliable_read||!nowValid||!tr)return {row:null,reason:'trickle_recheck_failed'};
      const growth=d.row.inBytes-first.row.inBytes;
      if(growth===0&&!first.noDefer&&dtMs<400)return {row:null,reason:'revalidate_jitter_wait',defer:true};
      const intervalTotal=tr.total-(first.trickleTotal??0);
      return growth>0&&growth*1000<this.slowBps*dtMs&&intervalTotal>=growth&&growth*4>=intervalTotal*3?
        d:{row:null,reason:'trickle_recheck_failed'};
    }
    if(!d.row){
      if(this.continuous&&!first.noDefer&&first.reason!=='stalled_own_successor'&&
        dt>0&&dt<=.4&&nowValid&&last.point.state==='DOWNLOAD'&&
        last.point.recently_productive===true&&last.point.reliable_read===true){
        const dj=this.consider(last,true);
        if(dj.row&&dj.reason!=='stalled_own_successor'&&fingerprint(first.row)===fingerprint(dj.row)&&
          dj.row.inBytes>=first.row.inBytes)
          return {row:null,reason:'revalidate_jitter_wait',defer:true};
      }
      return d;
    }
    const rescue=d.reason==='stalled_own_successor';
    const delta=d.row.inBytes-first.row.inBytes;
    const stillNearZero=dt>0&&dt<=.5&&delta>=0&&delta/dt<=POLICY.near_zero_Bps;
    const growthValid=this.continuous?(dt>0&&dt<=.5&&delta>0):d.row.inBytes>first.row.inBytes;
    if((rescue&&first.reason!==d.reason)||fingerprint(first.row)!==fingerprint(d.row)||
      (rescue?!stillNearZero:!growthValid))
      return {row:null,reason:'identity_changed_or_no_new_growth'};
    if(!nowValid)return {row:null,reason:'stale_before_dispatch'};
    return d;
  }
  afterAction(action,timeMs){
    if(this.sampling)this.sampling.afterAction();
    if(this.review)this.review.afterAction(action,timeMs/1000,this.playbackPolicy);
    this.detector.discardEvidence();this.detector.protect();this.gate.reset();
    this.own.afterAction(timeMs/1000);this.startup.afterAction(timeMs/1000);
    this.replacement=new Replacement(action);
  }
  audit(){
    // Informational only. This trial cannot be resumed after a crash or rerun.
    return {core:this.detector.checkpoint(),own:this.own.view(),
      startup:this.startup.view(false,'audit_only'),measurement:{episode:this.gate.episode,
      recoveryUsed:this.gate.recoveryUsed,holdUntil:this.gate.holdUntil},
      replacement:this.replacement?{old:this.replacement.old,absent:this.replacement.absent,
        known:[...this.replacement.known],growing:[...this.replacement.growing]}:null};
  }
}
module.exports={Pipeline,MeasurementGate,Replacement,POLICY,fingerprint};

};
__factories["src/autonomous/schedule"]=function(module,exports,require){
'use strict';
// One reviewed schedule and task limits for runtime, generation and preflight.
// Longer periods require separate tvOS lifetime acceptance before this value changes.
module.exports=Object.freeze({periodMs:120000,cron:'0 */2 * * * *',timeoutSeconds:120,
  reserveMs:300,checkpointMs:30000,readTimeoutMs:1000,readRetryMs:[1000,2000,4000],
  takeoverGraceMs:0,healthStaleMs:45000,finiteMaxAttempts:30,longMaxAttempts:100});

};
__factories["src/autonomous/ownership"]=function(module,exports,require){
'use strict';
// One-shot splitter, NOT a reusable read/write lease. Each generation uses new
// registers, never reused. Continuous mode reclaims old generations only after
// HEAD has advanced; begin fences every claim write against its parent HEAD. The at-most-one-winner
// proof requires individually atomic, coherent read/write registers; Surge's
// cross-JSC store semantics must still be qualified on the actual TV.
const schedule=require('./schedule');
const PREFIX='vidhub-autonomous-v1';
const HEAD=PREFIX+'-head';
const MAX_STATE=524288;
// Store-only control scripts also use this function. TV JSC need not have TextEncoder.
function byteLength(text){
  let bytes=text.length;
  for(let i=0;i<text.length;i++){
    const code=text.charCodeAt(i);
    if(code<128)continue;
    if(code<2048){bytes++;continue;}
    bytes+=2;
    if(code>=0xd800&&code<=0xdbff){
      const low=text.charCodeAt(i+1);
      if(low>=0xdc00&&low<=0xdfff)i++;
    }
  }
  return bytes;
}
const key=(g,s)=>PREFIX+'-g'+g+'-'+s;
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const identity=x=>typeof x==='string'&&/^[A-Za-z0-9-]{1,80}$/.test(x);
function* splitter(g,id){
  if(!integer(g)||!identity(id))throw Error('invalid_owner_identity');
  yield {op:'write',key:key(g,'race'),value:id};
  const door=yield {op:'read',key:key(g,'door')};
  if(door!==null)return false;
  yield {op:'write',key:key(g,'door'),value:'closed'};
  return (yield {op:'read',key:key(g,'race')})===id;
}
function claim(store,g,id){
  const it=splitter(g,id);let step=it.next();
  while(!step.done){
    const q=step.value;let v;
    if(q.op==='write'){
      if(store.write(q.key,q.value)!==true)throw Error('ownership_write_failed');
    }else v=store.read(q.key);
    step=it.next(v);
  }
  return step.value;
}
function parse(raw,max=MAX_STATE){
  if(typeof raw!=='string'||raw.length>max||(raw.length*3>max&&byteLength(raw)>max))throw Error('invalid_saved_state');
  const x=JSON.parse(raw);
  if(!x||typeof x!=='object'||Array.isArray(x))throw Error('invalid_saved_state');
  return x;
}
// Sealed excerpts are immutable and named by run/sequence. The generation state
// is the commit index: write/read back every page BEFORE committing that index.
// A crash can leave at most one unreferenced page per action (max 100), never a
// committed action whose page was intentionally skipped. Critical accounting,
// callbacks, timestamps and pipeline continuation stay in the generation state.
const DETAIL=['before','followup','decision','pre_action_targets','detailSamplesOmitted'];
const pageKey=(run,seq)=>PREFIX+'-'+run+'-action-'+seq;
function hydrate(store,s){
  if(!Array.isArray(s.actions))return s;
  for(const a of s.actions){
    if(!a.detailRef)continue;
    if(a.detailRef!==pageKey(s.runId,a.sequence))throw Error('invalid_evidence_reference');
    const page=parse(store.read(a.detailRef),16384);
    if(page.version!==1||page.runId!==s.runId||page.codeId!==s.codeId||page.sequence!==a.sequence||
      !page.detail||typeof page.detail!=='object'||Array.isArray(page.detail)||
      Object.keys(page.detail).some(k=>!DETAIL.includes(k))||!Array.isArray(page.detail.before)||
      !Array.isArray(page.detail.followup)||!page.detail.decision||!Array.isArray(page.detail.pre_action_targets))
      throw Error('evidence_page_mismatch');
    if(a.decision?.reason!==page.detail.decision.reason)throw Error('evidence_reason_mismatch');
    Object.assign(a,page.detail);delete a.detailRef;
    Object.defineProperty(a,'__sealedExcerpt',{value:true,configurable:true});
  }
  return s;
}
function writer(store){
  const cache=new Map();
  return function encode(s){
    if(!Array.isArray(s.actions))return JSON.stringify(s);
    const actions=s.actions.map(a=>{
      if(a.detailRef)return a;
      const sealed=s.closed&&s.terminal||a.startedMs!==null&&
        (s.updatedMs-a.startedMs>=30000||a.followupEndMs!==null&&s.updatedMs>=a.followupEndMs);
      if(!sealed)return a;
      const k=pageKey(s.runId,a.sequence);
      if(!cache.has(k)){
        const detail={};for(const field of DETAIL)if(a[field]!==undefined)detail[field]=a[field];
        const raw=JSON.stringify({version:1,runId:s.runId,codeId:s.codeId,sequence:a.sequence,detail});
        if(byteLength(raw)>16384)throw Error('evidence_page_capacity');
        const existing=store.read(k);
        if(existing!==null&&existing!==raw)throw Error('immutable_evidence_changed');
        if(existing===null&&(store.write(k,raw)!==true||store.read(k)!==raw))throw Error('evidence_write_failed');
        cache.set(k,true);
      }
      Object.defineProperty(a,'__sealedExcerpt',{value:true,configurable:true});
      const thin={...a,detailRef:k};for(const field of DETAIL)delete thin[field];
      thin.decision={reason:a.decision.reason};return thin;
    });
    return JSON.stringify({...s,storageVersion:2,actions});
  };
}
function health(s,t){
  if(!s)return null;
  let state=s.closed?(s.terminal?'ended':'waiting_next_batch'):'running';
  if(s.closed&&!s.terminal&&Number.isSafeInteger(s.sessionDeadlineMs)&&
    t>Math.max(s.sessionDeadlineMs,s.updatedMs)+schedule.periodMs+schedule.healthStaleMs)state='handoff_stalled';
  if(!s.closed&&Number.isSafeInteger(s.sessionDeadlineMs)&&t>=s.sessionDeadlineMs)state='interrupted';
  else if(!s.closed&&t-s.updatedMs>schedule.healthStaleMs)state='unresponsive';
  else if(!s.closed&&s.readFailures>0)state='retrying_read';
  else if(!s.closed&&s.lastTargetCount===0)state='waiting_target';
  else if(!s.closed&&s.lastTrafficState==='WAIT')state='waiting_download';
  const expiry=JSON.parse(s.binding).expiresMs;
  const afterDeadline=expiry!==null&&t>=expiry;
  if(afterDeadline&&!s.terminal)state='expired_awaiting_close';
  return {state,lastSuccessfulReadMs:s.lastSuccessfulReadMs??s.lastSampleMs??null,
    checkpointMs:s.updatedMs,sessionDeadlineMs:s.sessionDeadlineMs??null,
    expiresMs:JSON.parse(s.binding).expiresMs,readFailures:s.readFailures??0,
    readErrors:s.readErrors??0,recoveries:s.recoveries??0,lastFault:s.lastFault??null,
    diagnostics:s.diagnostics?{faultCounts:s.diagnostics.faultCounts,faultsDropped:s.diagnostics.faultsDropped,
      lastFault:s.diagnostics.faults.at(-1)??null,maxSavedGap:s.diagnostics.maxSavedGap}:null,
    actionsBlocked:s.terminal||s.continuous?.faultLocked===true||state==='handoff_stalled'||state==='interrupted'||state==='unresponsive'||state==='retrying_read'||afterDeadline,
    afterDeadline};
}
function head(store,details=true){
  const raw=store.read(HEAD);if(raw===null)return {raw:null,value:null,state:null};
  const h=parse(raw,2048);
  if(Object.keys(h).sort().join()!=='codeId,generation,runId,sessionId,version'||h.version!==1||
    !integer(h.generation)||!identity(h.sessionId)||!identity(h.runId)||
    typeof h.codeId!=='string'||!/^[a-f0-9]{64}$/.test(h.codeId))throw Error('invalid_head');
  const s=parse(store.read(key(h.generation,'state')));
  if(s.generation!==h.generation||s.sessionId!==h.sessionId||s.runId!==h.runId||s.codeId!==h.codeId||
    typeof s.closed!=='boolean'||typeof s.terminal!=='boolean')throw Error('head_state_mismatch');
  return {raw,value:h,state:details?hydrate(store,s):s};
}
// Continuous runtime admissions use non-overlapping cron slots. A slot's door
// is never reopened: after its commit deadline, every writer from that slot is
// fenced out and a later slot uses a fresh generation. No wall-clock lease is
// inferred for legacy/control callers that do not pass this option.
function begin(store,parent,runId,sessionId,codeId,makeState,recoveryAt=null,admission=null,encodeRoot=null){
  let generation=parent.value?parent.value.generation+1:0,deadline=null,slotStart=null;
  if(admission!==null){
    const t=admission.now(),anchor=parent.state?.sessionStartedMs;
    if(!integer(t)||!integer(anchor)||t<parent.state.updatedMs)throw Error('invalid_admission_clock');
    const base=Math.floor(anchor/schedule.periodMs)*schedule.periodMs+schedule.periodMs;
    const slot=Math.max(0,Math.floor((t-base)/schedule.periodMs));
    generation+=slot;slotStart=t;deadline=base+(slot+1)*schedule.periodMs;
    if(!integer(generation)||!integer(deadline))throw Error('invalid_admission_slot');
  }
  const fenced=recoveryAt!==null&&integer(recoveryAt)&&parent.state?.runId===runId&&
    parent.state.codeId===codeId&&integer(parent.state.sessionDeadlineMs)&&recoveryAt>=parent.state.sessionDeadlineMs+schedule.takeoverGraceMs;
  if(parent.state&&((!parent.state.closed&&!fenced)||(!parent.state.terminal&&parent.state.runId!==runId)))
    return {accepted:false,reason:'previous_worker_not_closed'};
  const fencedStore={read:store.read,write:(k,v)=>{
    if(admission!==null){const t=admission.now();
      if(!integer(t)||t<slotStart||t>=deadline)throw Error('admission_slot_expired');}
    if(store.read(HEAD)!==parent.raw)throw Error('parent_changed_during_claim');
    return store.write(k,v);
  }};
  if(!claim(fencedStore,generation,sessionId))return {accepted:false,reason:'splitter_not_won'};
  if(store.read(HEAD)!==parent.raw)throw Error('parent_changed_during_claim');
  const h={version:1,generation,runId,sessionId,codeId};
  const s=makeState(h),encode=writer(fencedStore),raw=encodeRoot?encodeRoot(s,encode):encode(s),header=JSON.stringify(h);
  if(byteLength(raw)>MAX_STATE||fencedStore.write(key(generation,'state'),raw)!==true||
    store.read(key(generation,'state'))!==raw)throw Error('initial_state_write_failed');
  if(fencedStore.write(HEAD,header)!==true||store.read(HEAD)!==header)throw Error('head_write_failed');
  return {accepted:true,header,state:s};
}
module.exports={PREFIX,HEAD,MAX_STATE,byteLength,key,splitter,claim,parse,head,begin,hydrate,writer,health,pageKey};

};
__factories["src/autonomous/snapshot"]=function(module,exports,require){
'use strict';
const {Pipeline,Replacement}=require('../pipeline');
const copy=x=>JSON.parse(JSON.stringify(x));
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const times=(x,keys)=>keys.every(k=>x[k]===null||finite(x[k]));
function exact(x,keys){
  if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).sort().join()!==keys.slice().sort().join())
    throw Error('snapshot_shape');
}
function pairs(x,limit){
  if(!Array.isArray(x)||x.length>limit||x.some(r=>!Array.isArray(r)||r.length!==2)||
    new Set(x.map(r=>r[0])).size!==x.length)throw Error('snapshot_pairs');
  return x;
}
function validFingerprint(id,fp){
  if(!integer(id)||typeof fp!=='string'||fp.length>100)return false;
  const parts=fp.split('/');
  if(parts.length!==3)return false;
  const [key,start,e]=parts,started=Number(start),engine=Number(e);
  return key===String(id)&&finite(started)&&started>0&&String(started)===start&&
    integer(engine)&&String(engine)===e;
}
// Numeric IDs are normally close together and a slot normally shares one engine.
// Keep start dates as their original decimal text, including sub-millisecond precision.
function packSeen(map){
  const rows=[...map];
  if(rows.length<16)return rows;
  const ids=[],starts=[];
  let engine=null,engines=null,prefix=null,previous=0;
  for(const [id,fp] of rows){
    if(!validFingerprint(id,fp))return rows;
    const [,start,e]=fp.split('/');
    if(engine===null)engine=Number(e);
    if(engine!==Number(e)&&engines===null)engines=Array(ids.length).fill(engine);
    if(engines!==null)engines.push(Number(e));
    ids.push(id-previous);previous=id;starts.push(start);
    if(prefix===null)prefix=start;
    else while(!start.startsWith(prefix))prefix=prefix.slice(0,-1);
  }
  return {engine:engines??engine,ids,prefix,starts:starts.map(s=>s.slice(prefix.length)).join(',')};
}
function unpackSeen(x,limit){
  if(Array.isArray(x))return pairs(x,limit);
  exact(x,['engine','ids','prefix','starts']);
  if(!Array.isArray(x.ids)||!x.ids.length||x.ids.length>limit||
    typeof x.prefix!=='string'||x.prefix.length>24||typeof x.starts!=='string')throw Error('snapshot_seen');
  const engines=Array.isArray(x.engine)?x.engine:null;
  if(engines?engines.length!==x.ids.length||!engines.every(integer):!integer(x.engine))throw Error('snapshot_seen');
  const starts=x.starts.split(',');
  if(starts.length!==x.ids.length)throw Error('snapshot_seen');
  let id=0;
  return pairs(x.ids.map((delta,i)=>{
    id+=delta;
    const start=x.prefix+starts[i],number=Number(start);
    if(!Number.isSafeInteger(delta)||!integer(id)||!finite(number)||number<=0||String(number)!==start)
      throw Error('snapshot_seen');
    return [id,id+'/'+start+'/'+(engines?engines[i]:x.engine)];
  }),limit);
}
function inspectJSON(x,depth=0){
  if(depth>15)throw Error('snapshot_depth');
  if(x===null||typeof x==='boolean')return;
  if(typeof x==='number'){if(!finite(x))throw Error('snapshot_number');return;}
  if(typeof x==='string'){if(x.length>65536)throw Error('snapshot_string');return;}
  if(!x||typeof x!=='object')throw Error('snapshot_value');
  if(Object.keys(x).length>1024)throw Error('snapshot_capacity');
  for(const k of Object.keys(x)){
    if(['__proto__','constructor','prototype'].includes(k))throw Error('snapshot_key');
    inspectJSON(x[k],depth+1);
  }
}
function capture(p){
  if(p.isTargetSet)return p.capture();
  const s=p.startup;
  return copy({version:1,...((p.explicitScope||p.scope&&['host','port','deviceName'].some(k=>p.scope[k]!==require('../core/detector').DEFAULTS[k])||p.slowBps!==2000000)?{scope:p.scope,slowBps:p.slowBps}:{}),...(p.continuous?{continuous:true}:{}),...(p.sampling?{sampling:p.sampling.s}:{}),...(p.review?{review:p.review.s}:{}),core:p.detector.checkpoint(),own:{actionAt:p.own.actionAt,lastClock:p.own.lastClock},
    startup:{clock:s.clock,previous:s.previous?{...s.previous,rows:[...s.previous.rows]}:null,
      history:s.history,tracks:[...s.tracks],quietSince:s.quietSince,waiting:s.waiting,waitOrigin:s.waitOrigin,
      start:s.start,end:s.end,source:s.source,episode:s.episode,awaitOwnSuccessor:s.awaitOwnSuccessor},
    gate:{episode:p.gate.episode,recoveryUsed:p.gate.recoveryUsed,holdUntil:p.gate.holdUntil,
      ...(p.continuous&&p.gate.holdStart!==null?{holdStart:p.gate.holdStart}:{})},
    replacement:p.replacement?{old:p.replacement.old,known:[...p.replacement.known],growing:[...p.replacement.growing],
      absent:p.replacement.absent,previous:p.replacement.previous}:null,seen:p.continuous?packSeen(p.seen):[...p.seen],lastTime:p.lastTime});
}
function restore(x){
  if(x.patternTargets){
    if(JSON.stringify(x).length>524288)throw Error('snapshot_capacity');inspectJSON(x);
    return require('../target-set').PatternTargets.restore(x);
  }
  if(x.targetSet){
    if(JSON.stringify(x).length>524288)throw Error('snapshot_capacity');inspectJSON(x);
    return require('../target-set').TargetSet.restore(x);
  }
  if(JSON.stringify(x).length>196608)throw Error('snapshot_capacity');inspectJSON(x);
  exact(x,['version','core','own','startup','gate','replacement','seen','lastTime',...('review' in x?['review']:[]),...('continuous' in x?['continuous']:[]),...('sampling' in x?['sampling']:[]),...('scope' in x?['scope','slowBps']:[])]);
  if(x.version!==1||!(x.lastTime===null||finite(x.lastTime)))throw Error('snapshot_version');
  if('continuous' in x&&x.continuous!==true)throw Error('snapshot_profile');
  const p=new Pipeline(x.continuous?'continuous-v1':'review' in x?'long-v1':null,x.scope??null,x.slowBps??2000000);if(x.scope)p.explicitScope=true;if(!p.detector.restore(x.core))throw Error('snapshot_core');
  const seen=unpackSeen(x.seen,p.review?1024:256);
  if(seen.some(([id,fp])=>!validFingerprint(id,fp)))throw Error('snapshot_seen');
  // All playback and trickle checks below consume the same validated legacy shape.
  x={...x,seen};
  if('sampling' in x)p.enableWaitSampling(x.sampling);
  if(p.review){
    const r=x.review;
    const optKeys=['successorFirstSeen','postActionSeen','siblingFast','fastHistory','roles','deep','matureDip','establishedMain','shortRamp','trickle'].filter(k=>k in r);
    exact(r,[...Object.keys(p.review.s),...optKeys]);
    if(!times(r,['actionAt','quietAt','emptyAt','emptyLast','entryAt'])||
      ('successorFirstSeen' in r&&!(r.successorFirstSeen===null||finite(r.successorFirstSeen)))||
      ('postActionSeen' in r&&(!r.postActionSeen||typeof r.postActionSeen!=='object'||Array.isArray(r.postActionSeen)||
        Object.keys(r.postActionSeen).length>8||Object.values(r.postActionSeen).some(v=>!finite(v))))||
      ('siblingFast' in r&&(!r.siblingFast||typeof r.siblingFast!=='object'||Array.isArray(r.siblingFast)||
        Object.keys(r.siblingFast).length>8||Object.values(r.siblingFast).some(v=>!finite(v))))||
      ('fastHistory' in r&&(!r.fastHistory||typeof r.fastHistory!=='object'||Array.isArray(r.fastHistory)||
        Object.keys(r.fastHistory).length>8||Object.values(r.fastHistory).some(v=>!finite(v))))||
      typeof r.hadTarget!=='boolean'||!integer(r.rescues)||r.rescues>1||
      !finite(r.progressSeconds)||r.progressSeconds<0||!integer(r.progressBytes)||
      typeof r.started!=='boolean'||typeof r.resumed!=='boolean'||
      ![null,'recovery_tracking_expired','successor_lost_or_ambiguous','successor_changed'].includes(r.disarmed)||
      !Array.isArray(r.known)||r.known.length>8||r.known.some(v=>typeof v!=='string')||
      ![r.old,r.successor].every(v=>v===null||typeof v==='string'))throw Error('snapshot_review');
    if('trickle' in r){
      const tr=r.trickle;
      if(!p.continuous||r.actionAt===null)throw Error('snapshot_trickle');
      if(tr.used===true)exact(tr,['used']);
      else{
        exact(tr,['id','at','bins','bytes','total','minBytes','minShare',...('cand' in tr?['cand']:[])]);
        if(!integer(tr.bins)||tr.bins>3||!integer(tr.bytes)||!integer(tr.total)||tr.bytes>tr.total||
          !(tr.id===null||x.seen.some(([,key])=>key===tr.id)&&!r.known.includes(tr.id))||
          !(tr.at===null||finite(tr.at)&&tr.at>=r.actionAt+5-1e-6&&tr.at<=x.lastTime)||
          ('cand' in tr&&(tr.bins!==0||tr.id!==null||!tr.cand||typeof tr.cand!=='object'||Array.isArray(tr.cand)||
            Object.keys(tr.cand).length>8||Object.entries(tr.cand).some(([k,v])=>!x.seen.some(([,key])=>key===k)||
              r.known.includes(k)||!integer(v)||v>tr.total)))||
          (tr.bins===0?tr.minBytes!==null||tr.minShare!==null:
            !tr.id||tr.at===null||tr.at<r.actionAt+5+6*tr.bins-1e-6||!integer(tr.minBytes)||tr.minBytes<32768||
            !finite(tr.minShare)||tr.minShare<.75||tr.minShare>1))throw Error('snapshot_trickle');
      }
    }
    if(r.previous){exact(r.previous,['t','bytes','readMs']);if(!finite(r.previous.t)||!integer(r.previous.bytes)||
      !finite(r.previous.readMs)||r.previous.readMs<0)throw Error('snapshot_review');}
    if(r.fast){exact(r.fast,['id','at']);if(typeof r.fast.id!=='string'||!finite(r.fast.at))throw Error('snapshot_review');}
    if('establishedMain' in r||'shortRamp' in r||'roles' in r||'deep' in r||'matureDip' in r){
      if(!p.continuous||!finite(x.lastTime)||!Array.isArray(x.seen))throw Error('snapshot_playback');
      const seen=new Map(x.seen.map(([id,key])=>[key,id]));
      const at=t=>finite(t)&&t<=x.lastTime;
      const validStreak=v=>{
        exact(v,['id','since']);
        if(!seen.has(v.id)||!at(v.since))throw Error('snapshot_playback');
      };
      if('establishedMain' in r){
        const m=r.establishedMain;
        exact(m,['id','challengedAt','lastFastAt']);
        if(!seen.has(m.id)||!(m.lastFastAt===null||at(m.lastFastAt))||!(m.challengedAt===null||at(m.challengedAt)))throw Error('snapshot_playback');
      }
      if('shortRamp' in r){
        const m=r.shortRamp;
        exact(m,['id','at','settled','rate']);
        if(!seen.has(m.id)||!at(m.at)||typeof m.settled!=='boolean'||!finite(m.rate)||m.rate<p.slowBps*2)
          throw Error('snapshot_playback');
      }
      if('deep' in r)validStreak(r.deep);
      if('matureDip' in r)validStreak(r.matureDip);
      if('roles' in r){
        exact(r.roles,['sides','lead']);
        if(r.roles.lead!==null)validStreak(r.roles.lead);
        const sides=r.roles.sides;
        if(!sides||typeof sides!=='object'||Array.isArray(sides)||Object.keys(sides).length>8)throw Error('snapshot_playback');
        const identities=new Set(Object.keys(sides));
        for(const [key,peers] of Object.entries(sides)){
          if(!seen.has(key)||!peers||typeof peers!=='object'||Array.isArray(peers)||
            !Object.keys(peers).length||Object.keys(peers).length>7)throw Error('snapshot_playback');
          for(const [peer,evidence] of Object.entries(peers)){
            exact(evidence,['peerId','at','rate']);identities.add(peer);
            if(key===peer||!integer(evidence.peerId)||seen.get(peer)!==evidence.peerId||
              !at(evidence.at)||!finite(evidence.rate)||evidence.rate<=0||evidence.rate>p.slowBps/2)throw Error('snapshot_playback');
          }
        }
        if(identities.size>8)throw Error('snapshot_playback');
      }
    }
    p.review.s=copy(r);
  }
  exact(x.own,['actionAt','lastClock']);if(!times(x.own,['actionAt','lastClock'])||
    (x.own.actionAt!==null&&(x.own.lastClock===null||x.own.actionAt>x.own.lastClock)))throw Error('snapshot_own');
  Object.assign(p.own,x.own);
  const s=x.startup;
  exact(s,['clock','previous','history','tracks','quietSince','waiting','waitOrigin','start','end','source','episode','awaitOwnSuccessor']);
  if(!times(s,['clock','quietSince','waitOrigin','start','end'])||!integer(s.episode)||
    typeof s.waiting!=='boolean'||typeof s.awaitOwnSuccessor!=='boolean'||
    ![null,'new_connection_first_seen','reused_connection_growth_bracket'].includes(s.source)||
    ((s.start===null)!==(s.end===null))||(s.start!==null&&Math.abs(s.end-s.start-4)>1e-6)||
    !Array.isArray(s.history)||s.history.length>64)throw Error('snapshot_startup');
  for(const r of s.history){exact(r,['t','total']);if(!finite(r.t)||!integer(r.total))throw Error('snapshot_history');}
  const tracks=pairs(s.tracks,8);
  for(const [k,r] of tracks){exact(r,['seen','seenWithBaseline','resumeAnchor']);
    if(typeof k!=='string'||!finite(r.seen)||typeof r.seenWithBaseline!=='boolean'||
      !(r.resumeAnchor===null||finite(r.resumeAnchor)))throw Error('snapshot_tracks');}
  let previous=null;
  if(s.previous){exact(s.previous,['time','read_ms','rows']);
    if(!finite(s.previous.time)||!finite(s.previous.read_ms)||s.previous.read_ms<0)throw Error('snapshot_previous');
    const rows=pairs(s.previous.rows,8);
    for(const [k,r] of rows)if(typeof k!=='string'||!r||!integer(r.id)||!integer(r.inBytes)||
      !finite(r.started)||!integer(r.engine))throw Error('snapshot_previous');
    previous={...s.previous,rows:new Map(rows)};}
  Object.assign(p.startup,copy(s),{previous,tracks:new Map(tracks)});
  exact(x.gate,['episode','recoveryUsed','holdUntil',...('holdStart' in x.gate?['holdStart']:[])]);
  if(!(x.gate.episode===null||typeof x.gate.episode==='string')||typeof x.gate.recoveryUsed!=='boolean'||
    !(x.gate.holdUntil===null||finite(x.gate.holdUntil))||
    ('holdStart' in x.gate&&!(x.gate.holdStart===null||finite(x.gate.holdStart))))throw Error('snapshot_gate');
  Object.assign(p.gate,{holdStart:null},x.gate);
  p.seen=new Map(seen);p.lastTime=x.lastTime;
  if(x.replacement){const r=x.replacement;exact(r,['old','known','growing','absent','previous']);
    if(typeof r.old!=='string'||!integer(r.absent)||r.absent>2||
      !Array.isArray(r.known)||!Array.isArray(r.growing)||r.known.length>8||r.growing.length>256||
      [...r.known,...r.growing].some(k=>typeof k!=='string'))throw Error('snapshot_replacement');
    p.replacement=Object.assign(Object.create(Replacement.prototype),copy(r),{known:new Set(r.known),growing:new Set(r.growing)});
  }
  // No artificial handoff reset. The original ingest functions detect a gap
  // above 0.5 s and quarantine evidence, while fixed action/startup deadlines stay.
  return p;
}
module.exports={capture,restore,inspectJSON};

};
__factories["src/autonomous/long-evidence"]=function(module,exports,require){
'use strict';
const owner=require('./ownership');
const {byteLength,MAX_STATE}=owner;
const {explain}=require('../policy/decision-evidence');
const fresh=()=>({version:1,timeline:[],decisions:[],decisionsDropped:0,lastDecisionKey:null,
  lastObservedBytes:0,retiredGenerations:0,generations:[],maxSavedBytes:0});
const integer=x=>Number.isSafeInteger(x)&&x>=0;
// Legacy maxima have no time. An equal observation can date them for the first time.
function shouldRecordPeak(value,maximum,atMs){
  return maximum===undefined||value>maximum||(value===maximum&&atMs===undefined);
}
function readBucket(ms){return ms<=10?0:ms<=25?1:ms<=50?2:ms<=100?3:4;}
function capacityFrame(e,skipped,t){
  if(!skipped&&!e.targetCapacitySkips?.active)return null;
  const c=e.targetCapacitySkips??(e.targetCapacitySkips={frames:0,maxSkippedHosts:0,lastSkippedMs:0,active:false});
  const wasActive=c.active;c.active=skipped>0;
  if(skipped){c.frames++;c.maxSkippedHosts=Math.max(c.maxSkippedHosts,skipped);c.lastSkippedMs=t;}
  if(wasActive===c.active)return null;
  return c.active?'target_capacity_enter':'target_capacity_exit';
}
function currentBin(s,t){
  const e=s.longEvidence;if(!e||!e.timeline.length)return null;
  const bin=e.timeline.at(-1),index=Math.floor((t-s.runStartedMs)/300000);
  return bin.index===index?bin:null;
}
function notePersistStart(s,t){
  const e=s.longEvidence;if(!e||!s.continuous)return;
  if(!e.persistStats)e.persistStats={count:0,timedCount:0,msSum:0,maxMs:0};
  if(e.persistStats.timedCount===undefined)e.persistStats.timedCount=0;
  e.persistStats.count++;
  const bin=currentBin(s,t);
  if(bin)bin.persistCount=(bin.persistCount??0)+1;
}
function notePersistDuration(s,t,ms){
  const e=s.longEvidence;if(!e||!s.continuous)return;
  const d=Math.max(0,Math.round(Number.isFinite(ms)?ms:0));
  if(!e.persistStats)e.persistStats={count:0,timedCount:0,msSum:0,maxMs:0};
  e.persistStats.timedCount=(e.persistStats.timedCount??0)+1;
  e.persistStats.msSum+=d;e.persistStats.maxMs=Math.max(e.persistStats.maxMs,d);
  const bin=currentBin(s,t);
  if(bin){
    bin.persistTimedCount=(bin.persistTimedCount??0)+1;
    bin.persistMsSum=(bin.persistMsSum??0)+d;
    if(shouldRecordPeak(d,bin.maxPersistMs,bin.maxPersistAtMs)){
      bin.maxPersistMs=d;bin.maxPersistAtMs=t;
    }
  }
}
function observe(s,f,d,compact,pipeline,meta=null){
  const e=s.longEvidence,t=f.received_ms,index=Math.floor((t-s.runStartedMs)/300000);
  let bin=e.timeline.at(-1);
  if(!bin||bin.index!==index){
    if(s.continuous){e.timeline=e.timeline.filter(b=>b.index>index-288);}
    else if(e.timeline.length>=291)throw Error('timeline_capacity');
    bin={...(f.targetId?{rateScope:'selected_target'}:{}),index,startMs:t,endMs:t,samples:0,bytes:0,download:0,waiting:0,uncertain:0,
      eligible:0,maxRate:0,rateSum:0,rateSamples:0,maxReadMs:0,
      ...(s.continuous?{readMsSum:0,readMsBuckets:[0,0,0,0,0],maxActiveReqs:0}:{})};e.timeline.push(bin);
  }
  bin.endMs=t;bin.samples++;bin.bytes+=Math.max(0,f.point.observed_received_bytes-e.lastObservedBytes);
  e.lastObservedBytes=f.point.observed_received_bytes;
  bin[f.point.state==='DOWNLOAD'?'download':f.point.state==='UNCERTAIN'?'uncertain':'waiting']++;
  if(d.row)bin.eligible++;
  if(Number.isFinite(f.point.phase_rate_Bps)){
    bin.maxRate=Math.max(bin.maxRate,f.point.phase_rate_Bps);bin.rateSum+=f.point.phase_rate_Bps;bin.rateSamples++;
  }
  bin.maxReadMs=Math.max(bin.maxReadMs,f.read_ms);
  if(s.continuous){
    const rm=Math.max(0,Math.round(Number.isFinite(f.read_ms)?f.read_ms:0));
    bin.readMsSum=(bin.readMsSum??0)+rm;
    if(!Array.isArray(bin.readMsBuckets))bin.readMsBuckets=[0,0,0,0,0];
    bin.readMsBuckets[readBucket(rm)]++;
    if(meta&&integer(meta.activeReqs)&&shouldRecordPeak(meta.activeReqs,bin.maxActiveReqs,bin.maxActiveReqsAtMs)){
      bin.maxActiveReqs=meta.activeReqs;bin.maxActiveReqsAtMs=t;
    }
  }
  // Bounded excerpts include protected candidates, not just dispatched actions.
  const coreRecovery=['start_one_recovery_observation','bounded_recovery_observation'].includes(f.point.decision_reason);
  const interesting=f.trickleAbort||coreRecovery||f.point.candidate||d.row||['start_executor_recovery_observation',
    'bounded_executor_recovery_observation','recent_fast_dip_confirmation','recovery_rescue_budget_exhausted',
    'recent_short_ramp_confirmation','paused_main_takeover_confirmation',
    'observed_secondary_download','awaiting_dominant_download','mature_download_dip'].includes(d.reason);
  const key=interesting?`${f.targetId??''}/${d.observation?.peerId??''}/${d.reason}/${f.trickleAbort??''}/${coreRecovery?f.point.decision_reason:''}/${f.point.main_id}/${f.point.low_since_s}`:null;
  if(key&&key!==e.lastDecisionKey){
    e.decisions.push({atMs:t,...(f.targetId?{targetId:f.targetId}:{}),reason:d.reason,eligible:!!d.row,point:compact,
      explanation:explain(pipeline,f,d),
      before:s.recent.filter((_,i)=>i%4===0).slice(-8)});
    if(e.decisions.length>24){e.decisions.shift();e.decisionsDropped++;}
  }
  e.lastDecisionKey=key;
  // Track sustained low-speed episodes (>=3s) suppressed without action, per target.
  if(s.continuous){
    if(pipeline?.isTargetSet&&Array.isArray(pipeline.frames)){
      for(let i=0;i<pipeline.frames.length;i++){
        const tf=pipeline.frames[i];
        let td=pipeline.decisions[i];
        if(td?.row&&pipeline.globalActionAt!==null&&tf.time_s-pipeline.globalActionAt<5)
          td={row:null,reason:'shared_reconnect_observation'};
        observeLowSpeed(e,tf,td,pipeline.rules[i].slowBps);
      }
    }else observeLowSpeed(e,f,d,pipeline?.slowBps??2000000);
  }
}
function observeLowSpeed(e,f,d,slowBps){
  const t=f.received_ms,p=f.point,tKey=f.targetId??'default';
  if(!e.__lowEps)Object.defineProperty(e,'__lowEps',{value:Object.create(null),writable:true,configurable:true,enumerable:false});
  const eps=e.__lowEps,ep=eps[tKey];
  const isLow=p.state==='DOWNLOAD'&&p.reliable_read===true&&Number.isFinite(p.phase_rate_Bps)&&p.phase_rate_Bps<slowBps;
  if(isLow&&!d?.row){
    if(!ep||ep.mainId!==p.main_id||t-ep.endMs>1500){
      if(ep&&ep.endMs-ep.startMs>=3000)flushLowEpisode(e,ep);
      eps[tKey]={startMs:t,endMs:t,targetId:f.targetId??null,mainId:p.main_id,minRateBps:Math.round(p.phase_rate_Bps),
        maxShortRateBps:Number.isFinite(p.short_rate_Bps)?Math.round(p.short_rate_Bps):null,reasons:{[d?.reason??'unknown']:1}};
    }else{
      ep.endMs=t;ep.minRateBps=Math.min(ep.minRateBps,Math.round(p.phase_rate_Bps));
      if(Number.isFinite(p.short_rate_Bps))ep.maxShortRateBps=Math.max(ep.maxShortRateBps??0,Math.round(p.short_rate_Bps));
      const r=d?.reason??'unknown';ep.reasons[r]=(ep.reasons[r]||0)+1;
    }
  }else if(ep){
    if(!d?.row&&ep.endMs-ep.startMs>=3000)flushLowEpisode(e,ep);
    delete eps[tKey];
  }
}
function flush(s){
  const e=s.longEvidence;if(!e||!e.__lowEps)return;
  for(const k of Object.keys(e.__lowEps)){
    const ep=e.__lowEps[k];
    if(ep&&ep.endMs-ep.startMs>=3000)flushLowEpisode(e,ep);
    delete e.__lowEps[k];
  }
}
function flushLowEpisode(e,ep){
  if(!e.suppressedLowSpeed)e.suppressedLowSpeed=[];
  const topReason=Object.entries(ep.reasons).sort((a,b)=>b[1]-a[1])[0]?.[0]??'unknown';
  e.suppressedLowSpeed.push({startMs:ep.startMs,endMs:ep.endMs,durationMs:ep.endMs-ep.startMs,
    ...(ep.targetId?{targetId:ep.targetId}:{}),minRateBps:ep.minRateBps,maxShortRateBps:ep.maxShortRateBps,topReason});
  if(e.suppressedLowSpeed.length>24){e.suppressedLowSpeed.shift();e.suppressedLowSpeedDropped=(e.suppressedLowSpeedDropped||0)+1;}
}
function recordRevalidateReject(s,reason){
  const e=s.longEvidence;if(!e||!s.continuous)return;
  if(!e.revalidateRejects)e.revalidateRejects={};
  const k=typeof reason==='string'&&/^[a-z_]{1,80}$/.test(reason)?reason:'unknown';
  e.revalidateRejects[k]=(e.revalidateRejects[k]||0)+1;
}
function boundAction(a){
  // Keep decisions and the complete action ledger. Decimate only sample detail,
  // explicitly count omitted points, and preserve excerpt endpoints.
  while(byteLength(JSON.stringify(a))>8192){
    const name=a.followup.length>=a.before.length?'followup':'before',rows=a[name];
    if(rows.length<=2)throw Error('action_record_capacity');
    const smaller=rows.filter((_,i)=>i===0||i===rows.length-1||i%2===0);
    a.detailSamplesOmitted=(a.detailSamplesOmitted||0)+rows.length-smaller.length;a[name]=smaller;
  }
}
// Leave 8 KiB room on non-terminal writes so closure, fault records and the
// next ownership header always fit within MAX_STATE.
const TERMINAL_RESERVE=8192;
function encodeRoot(s,encode){
  let raw=encode(s),bytes=byteLength(raw);
  const terminal=!!(s.closed&&s.terminal),limit=terminal?MAX_STATE:MAX_STATE-TERMINAL_RESERVE;
  const goal=limit,e=s.longEvidence;
  if(e&&bytes>goal){
    const sampling=s.samplingEvidence;
    const lists=[
      [e,'decisions','decisionsDropped'],[e,'suppressedLowSpeed','suppressedLowSpeedDropped'],
      [sampling,'resumes','resumesDropped'],[s,'recent','recentBudgetOmitted'],
      [s,'events','eventsBudgetOmitted'],[e,'timeline','timelineBudgetOmitted'],[sampling,'bins','binsBudgetOmitted']
    ];
    for(let pass=0;pass<3&&bytes>goal;pass++){
      let droppedAny=false;
      for(const [record,key,counter] of lists){
        const rows=record?.[key];
        if(!rows?.length)continue;
        const keepLast=key==='timeline'||key==='bins'?1:0;
        // Keep fault, closure and dispatch events, and preserve the current active bin.
        for(let i=0;rows.length-i>keepLast&&bytes>goal;){
          if(key==='events'&&!['replacement_observed','session_started','download_origin','target_capacity_enter','target_capacity_exit'].includes(rows[i].type)){i++;continue;}
          const item=rows[i];
          const prior=record[counter],alreadyDropped=key==='resumes'?record.resumesTotal-rows.length:0;
          const next=(prior??alreadyDropped)+1;
          bytes+=String(next).length+(prior===undefined?counter.length+4:-String(prior).length);
          bytes-=byteLength(JSON.stringify(item))+(rows.length>1?1:0);
          rows.splice(i,1);record[counter]=next;droppedAny=true;
          if(key==='timeline'){
            record.timelineBudgetOmittedSamples=(record.timelineBudgetOmittedSamples??0)+(item.samples||0);
            record.timelineBudgetOmittedBytes=(record.timelineBudgetOmittedBytes??0)+(item.bytes||0);
          }
        }
        if(bytes<=goal)break;
      }
      if(!droppedAny)break;
      raw=encode(s);bytes=byteLength(raw);
    }
  }
  if(bytes>limit)throw Error('evidence_capacity');
  // Record the actual stored-root measurement at the following checkpoint.
  if(e)e.maxRootBytes=Math.max(e.maxRootBytes??0,bytes);
  return raw;
}
function retire(s,store,owned,keep=2){
  const e=s.longEvidence;
  while(e.generations.length>keep){
    const generation=e.generations[0];
    if(store.read(owner.HEAD)!==owned||generation===s.generation)throw Error('retention_head_changed');
    const key=owner.key(generation,'state'),old=owner.parse(store.read(key));
    if(old.retired!==true&&((!old.closed&&!(Number.isSafeInteger(old.sessionDeadlineMs)&&s.sessionStartedMs>=old.sessionDeadlineMs))||old.terminal||old.runId!==s.runId||old.codeId!==s.codeId))
      throw Error('retention_state_mismatch');
    const raw=JSON.stringify({version:1,retired:true,generation,runId:s.runId,
      copiedInto:s.generation,reason:'normal_handoff_payload_compacted'});
    if(store.write(key,raw)!==true||store.read(key)!==raw)throw Error('retention_write_failed');
    // Splitter race/door registers, root, flags, and action accounting are never cleared.
    e.generations.shift();e.retiredGenerations++;
  }
}
function validate(e,runStartedMs,updatedMs){
  if(e&&'targetCapacitySkips' in e){
    const c=e.targetCapacitySkips;
    if(!c||Object.keys(c).sort().join()!=='active,frames,lastSkippedMs,maxSkippedHosts'||
      typeof c.active!=='boolean'||!integer(c.frames)||!c.frames||!integer(c.maxSkippedHosts)||
      !c.maxSkippedHosts||c.maxSkippedHosts>10000||!integer(c.lastSkippedMs))throw Error('invalid_long_evidence');
  }
  if(!e||e.version!==1||!Array.isArray(e.timeline)||e.timeline.length>291||
    !Array.isArray(e.decisions)||e.decisions.length>24||!Array.isArray(e.generations)||e.generations.length>3||
    e.generations.some(x=>!Number.isSafeInteger(x)||x<0)||
    !['decisionsDropped','retiredGenerations','maxSavedBytes','lastObservedBytes'].every(k=>integer(e[k]))||
    ('timelineBudgetOmitted' in e&&!integer(e.timelineBudgetOmitted))||
    ('timelineBudgetOmittedSamples' in e&&!integer(e.timelineBudgetOmittedSamples))||
    ('timelineBudgetOmittedBytes' in e&&!integer(e.timelineBudgetOmittedBytes))||
    ('suppressedLowSpeed' in e&&(!Array.isArray(e.suppressedLowSpeed)||e.suppressedLowSpeed.length>24))||
    ('suppressedLowSpeedDropped' in e&&!(Number.isSafeInteger(e.suppressedLowSpeedDropped)&&e.suppressedLowSpeedDropped>=0))||
    ('revalidateRejects' in e&&(!e.revalidateRejects||typeof e.revalidateRejects!=='object'||Array.isArray(e.revalidateRejects)))||
    ('persistStats' in e&&(!e.persistStats||typeof e.persistStats!=='object'||Array.isArray(e.persistStats)||
      !['count','msSum','maxMs'].every(k=>integer(e.persistStats[k]))||
      ('timedCount' in e.persistStats&&(!integer(e.persistStats.timedCount)||e.persistStats.timedCount>e.persistStats.count))))||
    e.timeline.some(b=>
      ('readMsSum' in b&&!integer(b.readMsSum))||
      ('readMsBuckets' in b&&(!Array.isArray(b.readMsBuckets)||b.readMsBuckets.length!==5||!b.readMsBuckets.every(integer)))||
      ('maxActiveReqs' in b&&!integer(b.maxActiveReqs))||
      ('maxActiveReqsAtMs' in b&&(!('maxActiveReqs' in b)||!integer(b.maxActiveReqsAtMs)||
        !(b.startMs<=b.maxActiveReqsAtMs&&b.maxActiveReqsAtMs<=b.endMs)))||
      ('persistCount' in b&&!integer(b.persistCount))||
      ('persistTimedCount' in b&&!integer(b.persistTimedCount))||
      ('persistMsSum' in b&&!integer(b.persistMsSum))||
      ('maxPersistMs' in b&&!integer(b.maxPersistMs))||
      ('maxPersistAtMs' in b&&(!('maxPersistMs' in b)||!integer(b.maxPersistAtMs)||!(b.startMs<=b.maxPersistAtMs)||
        (runStartedMs!==undefined&&Math.floor((b.maxPersistAtMs-runStartedMs)/300000)!==b.index)||
        (updatedMs!==undefined&&b.maxPersistAtMs>updatedMs)))))
    throw Error('invalid_long_evidence');
}
module.exports={fresh,observe,boundAction,retire,validate,recordRevalidateReject,flush,capacityFrame,encodeRoot,
  notePersistStart,notePersistDuration};

};
__factories["src/autonomous/diagnostics"]=function(module,exports,require){
'use strict';
// Evidence only. No decision gates, network calls or automatic fault attribution.
const LIMIT=32;
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const fresh=()=>({version:1,faults:[],faultsDropped:0,faultCounts:{},maxSavedGap:null});
const TYPES=['session_interrupted','read_failure','terminal_fault','engine_rebaseline','identity_rebaseline'];
function validate(d){
  if(!d||d.version!==1||!Array.isArray(d.faults)||d.faults.length>LIMIT||!integer(d.faultsDropped)||
    !d.faultCounts||Object.keys(d.faultCounts).some(k=>!TYPES.includes(k)||!integer(d.faultCounts[k]))||
    Object.values(d.faultCounts).reduce((a,b)=>a+b,0)!==d.faults.length+d.faultsDropped)
    throw Error('invalid_diagnostic_ledger');
  for(const f of d.faults){
    if(!TYPES.includes(f.type)||!integer(f.detectedMs)||!integer(f.generation)||
      typeof f.sessionId!=='string'||f.sessionId.length>80||
      typeof f.reason!=='string'||!/^[a-z_]{1,80}$/.test(f.reason)||
      !['lastCheckpointMs','lastSuccessfulReadMs','previousDeadlineMs','expectedEngine','observedEngine']
        .every(k=>f[k]===null||integer(f[k])))throw Error('invalid_diagnostic_fault');
    if(f.type==='identity_rebaseline'){
      const x=f.identity,fp=v=>{
        if(typeof v!=='string'||v.length>100)return false;
        const parts=v.split('/');
        if(parts.length!==3)return false;
        const [k,s,e]=parts,sn=Number(s),en=Number(e);
        return /^[0-9]+$/.test(k)&&Number.isFinite(sn)&&sn>0&&String(sn)===s&&integer(en)&&String(en)===e;
      };
      if(!x||!(x.targetId===null||typeof x.targetId==='string'&&x.targetId.length<=64)||
        !Array.isArray(x.changes)||x.changes.length<1||x.changes.length>8||
        x.changes.some(c=>!integer(c.id)||!fp(c.previous)||!fp(c.current)||c.previous===c.current||
          !c.previous.startsWith(c.id+'/')||!c.current.startsWith(c.id+'/')))throw Error('invalid_identity_diagnostic');
    }
  }
  const g=d.maxSavedGap;
  if(g!==null&&(!integer(g.fromMs)||!integer(g.toMs)||g.toMs<=g.fromMs||g.gapMs!==g.toMs-g.fromMs||
    !integer(g.generation)||typeof g.sessionId!=='string'||g.sessionId.length>80||
    !['previousCheckpointMs','previousSuccessfulReadMs'].every(k=>g[k]===null||integer(g[k]))||
    !['same_session','normal_handoff','interrupted_handoff'].includes(g.context)))
    throw Error('invalid_diagnostic_gap');
  return d;
}
function fault(d,type,s,t,reason,extra={}){
  if(!TYPES.includes(type))throw Error('invalid_diagnostic_type');
  d.faultCounts[type]=(d.faultCounts[type]||0)+1;
  d.faults.push({type,detectedMs:t,generation:s.generation,sessionId:s.sessionId,reason,
    lastCheckpointMs:extra.lastCheckpointMs??s.updatedMs??null,
    lastSuccessfulReadMs:s.lastSuccessfulReadMs??null,
    previousDeadlineMs:extra.previousDeadlineMs??null,
    expectedEngine:s.streamId??null,observedEngine:extra.observedEngine??null,
    ...(type==='identity_rebaseline'?{identity:extra.identity}:{})});
  if(d.faults.length>LIMIT){d.faults.shift();d.faultsDropped++;}
  validate(d);
}
function gap(d,s,fromMs,toMs,context,previousCheckpointMs){
  if(fromMs===null||toMs<=fromMs||(d.maxSavedGap&&toMs-fromMs<=d.maxSavedGap.gapMs))return;
  // Use successful-read end timestamps, not rounded speeds or invented zeroes.
  // Across an interruption the first endpoint is a *saved* checkpoint; this is
  // not proof the process/network was down for the whole interval.
  d.maxSavedGap={fromMs,toMs,gapMs:toMs-fromMs,generation:s.generation,sessionId:s.sessionId,
    context,previousCheckpointMs,previousSuccessfulReadMs:fromMs};
  validate(d);
}
const normalReasons=new Set(['normal_yield','trial_complete','trial_complete_after_handoff',
  'trial_complete_after_interruption','operator_stop','local_stop','no_target_within_wait_budget']);
module.exports={LIMIT,fresh,validate,fault,gap,isFault:reason=>!normalReasons.has(reason)};

};
__factories["src/autonomous/sampling-evidence"]=function(module,exports,require){
'use strict';
// Read-only telemetry. No policy input, timers, API calls or extra persistence.
const {FAST,WAIT,ABSENT}=require('../policy/wait-sampling');
const BIN_MS=300000,MAX_BINS=288,MAX_RESUMES=32;
const COLUMNS=['targetFast','targetWait','targetAbsent','noTargetFast','noTargetWait','noTargetAbsent'];
const zero=()=>[0,0,0,0,0,0],sum=a=>a.reduce((n,x)=>n+x,0);
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const key=r=>`${r.id}/${r.started}/${r.engine}`;
function validate(e,samples){
  const cells=x=>Array.isArray(x)&&x.length===6&&x.every(integer);
  if(!e||e.version!==1||e.waitPeriodMs!==WAIT||!integer(e.baselineSamples)||!cells(e.totals)||
    e.baselineSamples+sum(e.totals)!==samples||!integer(e.resumesTotal)||!integer(e.unmeasuredWaitExits)||
    !Array.isArray(e.bins)||e.bins.length>MAX_BINS||!Array.isArray(e.resumes)||
    ('binsBudgetOmitted' in e&&!integer(e.binsBudgetOmitted))||
    e.resumes.length>MAX_RESUMES||(e.resumesDropped===undefined?e.resumes.length!==Math.min(e.resumesTotal,MAX_RESUMES):
      !integer(e.resumesDropped)||e.resumes.length+e.resumesDropped!==e.resumesTotal)||
    e.bins.some((b,i)=>!integer(b.index)||!integer(b.startMs)||!integer(b.endMs)||b.endMs<b.startMs||
      !cells(b.counts)||i>0&&b.index<=e.bins[i-1].index)||
    e.totals.some((v,i)=>e.bins.reduce((n,b)=>n+b.counts[i],0)>v)||
    e.resumes.some((r,i)=>r.sequence!==e.resumesTotal-e.resumes.length+i+1||
      ![r.lastUnchangedRead,r.firstGrowthRead].every(a=>Array.isArray(a)&&a.length===2&&a.every(integer)&&a[1]>=a[0])||
      r.firstGrowthRead[0]<r.lastUnchangedRead[1]||!integer(r.growthBytes)||!r.growthBytes||
      !integer(r.observationBoundMs)||r.observationBoundMs!==r.firstGrowthRead[1]-r.lastUnchangedRead[0]||
      !integer(r.updatedMs)||r.updatedMs<r.firstGrowthRead[1]||
      !['firstFastReadMs','firstDownloadMs','guardUntilMs','firstEligibleMs','endMs'].every(k=>
        r[k]===null||integer(r[k])&&r[k]>=r.firstGrowthRead[1])||
      ![null,'quiet_again','identity_changed','read_gap','action','session_boundary','read_failure'].includes(r.endReason)||
      ('targetId' in r&&(typeof r.targetId!=='string'||!r.targetId.length||r.targetId.length>64))||
      ((r.endMs===null)!==(r.endReason===null))))throw Error('invalid_sampling_evidence');
}
class SamplingEvidence {
  constructor(state){
    this.state=state;this.previous=null;this.previousRows=null;this.prevByTarget=new Map();this.prevRowsByTarget=new Map();this.openByTarget=new Map();
    if(!state.samplingEvidence)state.samplingEvidence={version:1,waitPeriodMs:WAIT,
      baselineSamples:state.samples,totals:zero(),bins:[],resumes:[],resumesTotal:0,unmeasuredWaitExits:0};
    // A new session has no adjacent raw observations; never bridge the gap.
    for(const r of state.samplingEvidence.resumes)if(r.endMs===null){r.endMs=r.updatedMs;r.endReason='session_boundary';}
  }
  close(reason,t,targetId=null){
    const stamp=Math.round(t);
    if(targetId!==null){
      const open=this.openByTarget.get(targetId);
      if(open){open.endMs=Math.max(open.updatedMs,stamp);open.endReason=reason;this.openByTarget.delete(targetId);}
      if(reason!=='quiet_again'){this.prevByTarget.delete(targetId);this.prevRowsByTarget.delete(targetId);}
      return;
    }
    for(const open of this.openByTarget.values()){open.endMs=Math.max(open.updatedMs,stamp);open.endReason=reason;}
    this.openByTarget.clear();
    if(reason!=='quiet_again'){this.previous=null;this.previousRows=null;this.prevByTarget.clear();this.prevRowsByTarget.clear();}
  }
  observe(f,d,pipeline=null){
    const e=this.state.samplingEvidence,t=Math.round(f.received_ms),start=t-Math.round(f.read_ms);
    const cadence=[FAST,WAIT,ABSENT].indexOf(f.sampling.periodMs);
    if(cadence<0)throw Error('unknown_sampling_cadence');
    const cell=cadence+((f.allTargetCount??f.targets.length)?0:3),index=Math.floor((t-this.state.runStartedMs)/BIN_MS);
    let bin=e.bins.at(-1);
    if(!bin||bin.index!==index){e.bins=e.bins.filter(b=>b.index>index-MAX_BINS);
      bin={index,startMs:t,endMs:t,counts:zero()};e.bins.push(bin);}
    bin.endMs=t;bin.counts[cell]++;e.totals[cell]++;
    const frames=pipeline?.isTargetSet?pipeline.frames:[f];
    if(pipeline?.isTargetSet){
      if(pipeline.evictedWaitExits>0)e.unmeasuredWaitExits+=pipeline.evictedWaitExits;
      const activeIds=new Set(frames.map(x=>x.targetId??'default'));
      for(const k of [...this.openByTarget.keys()])if(!activeIds.has(k))this.close('identity_changed',t,k);
      for(const k of this.prevByTarget.keys())if(!activeIds.has(k))this.prevByTarget.delete(k);
      for(const k of this.prevRowsByTarget.keys())if(!activeIds.has(k))this.prevRowsByTarget.delete(k);
    }
    for(let fi=0;fi<frames.length;fi++){
      const tf=frames[fi],tid=tf.targetId??'default';
      const td=pipeline?.isTargetSet?(pipeline.decisions?.[fi]??{row:null}):d;
      const r=tf.targets.length===1?tf.targets[0]:null,p=this.prevByTarget.get(tid)??null;
      const prevRows=this.prevRowsByTarget.get(tid)??null;
      const curRows=tf.targets.length>1?new Map(tf.targets.map(x=>[key(x),x.inBytes])):null;
      const same=!!(p&&r&&p.key===key(r));
      const reliable=same&&tf.point.reliable_read===true&&tf.read_ms<=250&&p.readMs<=250&&
        tf.time_s*1000>p.midMs&&tf.time_s*1000-p.midMs<=500+1e-6&&r.inBytes>=p.bytes;
      const multiSame=!!(curRows&&prevRows&&tf.targets.length===prevRows.map.size&&
        tf.targets.every(x=>prevRows.map.has(key(x))));
      const multiReliable=multiSame&&tf.point.reliable_read===true&&tf.read_ms<=250&&prevRows.readMs<=250&&
        tf.time_s*1000>prevRows.midMs&&tf.time_s*1000-prevRows.midMs<=500+1e-6&&
        tf.targets.every(x=>x.inBytes>=prevRows.map.get(key(x)));
      const multiGrowth=multiReliable?tf.targets.reduce((n,x)=>n+(x.inBytes-prevRows.map.get(key(x))),0):0;
      const anySame=same||multiSame,anyReliable=reliable||multiReliable;
      if(this.openByTarget.has(tid)&&(!anySame||!anyReliable))this.close(anySame?'read_gap':'identity_changed',t,tid);
      const fromWait=tf.sampling.fromWait!==undefined?tf.sampling.fromWait:
        (tf.sampling.periodMs===WAIT&&(tf.sampling.intent!==null||tf.sampling.guardStartMs===tf.received_ms));
      if(fromWait){
        if(!anyReliable)e.unmeasuredWaitExits++;
        else {
          const growth=reliable?r.inBytes-p.bytes:multiGrowth;
          const prior=reliable?p:prevRows;
          if(growth>0){
            // True growth began somewhere between these observations. The bound
            // includes API read time; it is NOT an exact measured detection delay.
            const event={sequence:++e.resumesTotal,...(tf.targetId?{targetId:tf.targetId}:{}),
              lastUnchangedRead:[prior.startMs,prior.endMs],firstGrowthRead:[start,t],
              observationBoundMs:t-prior.startMs,growthBytes:growth,updatedMs:t,
              firstFastReadMs:null,firstDownloadMs:null,guardUntilMs:null,firstEligibleMs:null,endMs:null,endReason:null};
            e.resumes.push(event);if(e.resumes.length>MAX_RESUMES){
              e.resumes.shift();if(e.resumesDropped!==undefined)e.resumesDropped++;
            }
            const existing=this.openByTarget.get(tid);
            if(existing){existing.endMs=Math.max(existing.updatedMs,t);existing.endReason='identity_changed';}
            this.openByTarget.set(tid,event);
          }
        }
      }
      const open=this.openByTarget.get(tid);
      if(open){open.updatedMs=t;
        if(anyReliable&&f.sampling.periodMs===FAST&&open.firstFastReadMs===null)open.firstFastReadMs=t;
        if(anyReliable&&tf.point.state==='DOWNLOAD'&&open.firstDownloadMs===null)open.firstDownloadMs=t;
        if(tf.sampling.guardUntilMs!==null&&tf.sampling.guardUntilMs>=open.firstGrowthRead[1])open.guardUntilMs=Math.round(tf.sampling.guardUntilMs);
        if(td.row&&open.firstEligibleMs===null)open.firstEligibleMs=t;}
      const nextPrev=r?{key:key(r),bytes:r.inBytes,startMs:start,endMs:t,midMs:tf.time_s*1000,readMs:tf.read_ms}:null;
      const nextPrevRows=curRows?{map:curRows,startMs:start,endMs:t,midMs:tf.time_s*1000,readMs:tf.read_ms}:null;
      if(nextPrev)this.prevByTarget.set(tid,nextPrev);else this.prevByTarget.delete(tid);
      if(nextPrevRows)this.prevRowsByTarget.set(tid,nextPrevRows);else this.prevRowsByTarget.delete(tid);
      if(tf===f||!pipeline?.isTargetSet){this.previous=nextPrev;this.previousRows=nextPrevRows;}
    }
  }
  planned(pipeline,t){
    if(!this.openByTarget.size)return;
    if(pipeline.isTargetSet){
      for(const [i,p] of pipeline.pipelines.entries())
        if(p.sampling.confirmedQuiet)this.close('quiet_again',t,pipeline.rules[i].id);
    }else if(pipeline.sampling.confirmedQuiet)this.close('quiet_again',t);
  }
}
module.exports={SamplingEvidence,validate,COLUMNS,BIN_MS,MAX_BINS,MAX_RESUMES};

};
__factories["src/autonomous/rolling-budget"]=function(module,exports,require){
'use strict';
// Pure rolling ledger used by the continuous runtime allowance.
// A reservation consumes capacity even if dispatch/reply is subsequently unknown.
// The caller must persist and read back `next` under exclusive ownership BEFORE
// dispatch. Never create a fresh ledger merely because a run/session changed.
const WINDOW_MS=86400000,MAX_LIMIT=200;
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&
  Object.keys(x).sort().join()===keys.slice().sort().join();
function validate(s){
  if(!exact(s,['version','scope','limit','windowMs','observedMs','totalReserved','entries'])||s.version!==1||
    typeof s.scope!=='string'||!/^[a-z0-9-]{8,80}$/.test(s.scope)||(s.limit!==null&&(!integer(s.limit)||s.limit<1||s.limit>MAX_LIMIT))||
    s.windowMs!==WINDOW_MS||!integer(s.observedMs)||!integer(s.totalReserved)||
    !Array.isArray(s.entries)||s.entries.length>(s.limit===null?MAX_LIMIT:s.limit)||s.entries.length>s.totalReserved)
    throw Error('invalid_rolling_budget');
  let lastTime=null;
  for(let i=0;i<s.entries.length;i++){
    const e=s.entries[i];
    if(!exact(e,['sequence','reservedMs'])||!integer(e.sequence)||
      e.sequence!==s.totalReserved-s.entries.length+i+1||!integer(e.reservedMs)||
      e.reservedMs>s.observedMs||(lastTime!==null&&e.reservedMs<lastTime))
      throw Error('invalid_rolling_budget_entry');
    lastTime=e.reservedMs;
  }
  return s;
}
function fresh(scope,now,limit=100){
  return validate({version:1,scope,limit,windowMs:WINDOW_MS,observedMs:now,totalReserved:0,entries:[]});
}
function advance(s,now){
  validate(s);
  if(!integer(now)||now<s.observedMs)throw Error('rolling_budget_clock_rollback');
  // The interval is (now - 24h, now]. An attempt releases its slot exactly when
  // it reaches 24h, independently of local midnight or the current worker.
  return {...s,observedMs:now,entries:s.entries.filter(e=>now-e.reservedMs<WINDOW_MS).map(e=>({...e}))};
}
function view(s,now){
  const n=advance(s,now);
  if(n.limit===null)return {scope:n.scope,limit:null,windowMs:n.windowMs,unlimited:true,used:null,remaining:null,
    retainedReservations:n.entries.length,totalReserved:n.totalReserved,nextReleaseMs:null};
  return {scope:n.scope,limit:n.limit,windowMs:n.windowMs,used:n.entries.length,remaining:n.limit-n.entries.length,
    totalReserved:n.totalReserved,nextReleaseMs:n.entries.length?n.entries[0].reservedMs+n.windowMs:null};
}
function prepareReservation(s,now,expectedSequence){
  const next=advance(s,now);
  // A lost acknowledgement cannot turn a retried reservation into another slot.
  if(!integer(expectedSequence)||expectedSequence!==next.totalReserved+1)
    throw Error('rolling_budget_sequence_mismatch');
  if(next.limit!==null&&next.entries.length>=next.limit)return {allowed:false,next,reason:'rolling_budget_exhausted'};
  next.totalReserved=expectedSequence;
  const reservation={sequence:expectedSequence,reservedMs:now};next.entries.push(reservation);
  // Unlimited admission still has durable sequence accounting and bounded storage.
  if(next.limit===null&&next.entries.length>MAX_LIMIT)next.entries.shift();
  validate(next);return {allowed:true,next,reservation,reason:'reserved_requires_durable_commit'};
}
module.exports={WINDOW_MS,MAX_LIMIT,fresh,validate,advance,view,prepareReservation};

};
__factories["src/autonomous/allowance"]=function(module,exports,require){
'use strict';
const rolling=require('./rolling-budget');
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const copy=x=>JSON.parse(JSON.stringify(x));
function grants(g){
  if(!g||g.version!==1||!integer(g.sequence)||!Array.isArray(g.entries)||g.entries.length>8)throw Error('invalid_grants');
  let last=0;
  for(const x of g.entries){
    if(!integer(x.sequence)||x.sequence<=last||x.sequence>g.sequence||!integer(x.count)||x.count<1||x.count>100||
      !integer(x.issuedMs)||!integer(x.expiresMs)||x.expiresMs<=x.issuedMs||x.expiresMs-x.issuedMs>86400000||
      typeof x.id!=='string'||!/^[a-f0-9]{32}$/.test(x.id))throw Error('invalid_grant');
    last=x.sequence;
  }
  return g;
}
function fresh(scope,t,limit=100){return {version:1,base:rolling.fresh(scope,t,limit),totalReserved:0,grantSequence:0,uses:[]};}
function validate(s){
  if(!s||s.version!==1||!integer(s.totalReserved)||!integer(s.grantSequence)||!Array.isArray(s.uses)||s.uses.length>8)
    throw Error('invalid_allowance');
  rolling.validate(s.base);
  if(s.totalReserved<s.base.totalReserved)throw Error('invalid_allowance_total');
  let last=0;
  for(const u of s.uses){
    grants({version:1,sequence:s.grantSequence,entries:[u]});
    if(u.sequence<=last||!integer(u.used)||u.used>u.count)throw Error('invalid_grant_usage');last=u.sequence;
  }
  return s;
}
function sync(s,g,t){
  validate(s);grants(g);
  if(g.sequence<s.grantSequence)throw Error('grant_ledger_rollback');
  const next=copy(s);next.base=rolling.advance(s.base,t);
  for(const u of s.uses){
    const match=g.entries.find(x=>x.sequence===u.sequence);
    if(t<u.expiresMs&&(!match||['id','count','issuedMs','expiresMs'].some(k=>match[k]!==u[k])))
      throw Error('active_grant_changed');
  }
  next.uses=g.entries.filter(x=>t<x.expiresMs).map(x=>{
    const old=s.uses.find(u=>u.sequence===x.sequence);
    if(x.issuedMs>t||(!old&&x.sequence<=s.grantSequence))throw Error('unaccounted_grant');
    return {...x,used:old?.used??0};
  });next.grantSequence=g.sequence;return validate(next);
}
function view(s,t){
  validate(s);const base=rolling.view(s.base,t),extra=s.uses.filter(u=>t<u.expiresMs);
  return {base,extra:extra.map(u=>({...u,remaining:u.count-u.used})),
    ...(base.unlimited?{unlimited:true}:{}),
    remaining:base.unlimited?null:base.remaining+extra.reduce((n,u)=>n+u.count-u.used,0),totalReserved:s.totalReserved,
    grantSequence:s.grantSequence};
}
function reserve(s,t){
  const next=copy(validate(s));next.base=rolling.advance(s.base,t);const v=view(next,t);
  if(!v.unlimited&&!v.remaining)return {allowed:false,next};
  let source;
  if(v.base.unlimited||v.base.remaining){const r=rolling.prepareReservation(next.base,t,next.base.totalReserved+1);next.base=r.next;source={kind:'base',sequence:r.reservation.sequence};}
  else {const u=next.uses.filter(u=>t<u.expiresMs&&u.used<u.count).sort((a,b)=>a.expiresMs-b.expiresMs||a.sequence-b.sequence)[0];
    u.used++;source={kind:'grant',id:u.id,sequence:u.sequence,used:u.used,expiresMs:u.expiresMs};}
  next.totalReserved++;if(!integer(next.totalReserved))throw Error('allowance_counter_capacity');
  return {allowed:true,next,source};
}
const limitRank=limit=>limit===null?Infinity:(limit===undefined?100:limit);
function available(s,t){const v=view(s,t);return v.unlimited===true||v.remaining>0;}
module.exports={fresh,validate,grants,sync,view,reserve,limitRank,available};

};
__factories["src/autonomous/continuous"]=function(module,exports,require){
'use strict';
const owner=require('./ownership'),allowance=require('./allowance');
const integer=x=>Number.isSafeInteger(x)&&x>=0;
function validateBinding(b,validate){
  if(typeof b.budgetScope!=='string'||!/^[a-z0-9-]{16,64}$/.test(b.budgetScope)||
    !(b.durationMs===null||integer(b.durationMs)&&b.durationMs<=86400000)||
    !(b.maxAttempts===null||integer(b.maxAttempts)&&b.maxAttempts<=100)||
    (b.durationMs===null)!==(b.expiresMs===null)||b.mode==='diagnostic')throw Error('invalid_continuous_binding');
  const normalized={...b,profile:'long-v1',durationMs:b.durationMs??86400000,
    expiresMs:b.expiresMs??b.notBeforeMs+86400000,maxAttempts:b.maxAttempts??(b.mode==='observe'?0:100)};
  delete normalized.budgetScope;delete normalized.engineRecovery;delete normalized.baseLimit;
  if('targets' in b){require('./jobs').targetRules(b);delete normalized.targets;}
  if('baseLimit' in b&&![100,200,null].includes(b.baseLimit))throw Error('invalid_base_limit');
  if('engineRecovery' in b&&!['auto','pause'].includes(b.engineRecovery))throw Error('invalid_engine_recovery');
  validate(normalized);return b;
}
function fresh(b,parent,t){
  if(parent?.continuous){
    const c=parent.continuous;
    if(c.scope!==b.budgetScope||c.target!==b.host||c.device!==b.deviceName||
      c.faultLocked||!parent.terminal)throw Error('continuous_budget_locked_or_scope_changed');
    allowance.validate(c.allowance);
    const next=JSON.parse(JSON.stringify(c));
    if(b.baseLimit!==undefined){
      if(allowance.limitRank(b.baseLimit)<allowance.limitRank(c.allowance.base.limit))throw Error('base_limit_decrease_requires_review');
      next.allowance.base.limit=b.baseLimit;allowance.validate(next.allowance);
    }
    return {...next,actionsDropped:0,actionGcThrough:0,inheritedActionAt:parent.pipeline.own.actionAt,runBaseTotal:c.allowance.totalReserved};
  }
  return {version:1,scope:b.budgetScope,target:b.host,device:b.deviceName,
    allowance:allowance.fresh(b.budgetScope,t,b.baseLimit===undefined?100:b.baseLimit),runBaseTotal:0,actionsDropped:0,
    actionGcThrough:0,inheritedActionAt:null,ownerGcThrough:parent?.generation??-1,faultLocked:false};
}
function validateState(c,b){
  if(!c||c.version!==1||c.scope!==b.budgetScope||c.target!==b.host||c.device!==b.deviceName||
    typeof c.faultLocked!=='boolean'||!['runBaseTotal','actionsDropped','actionGcThrough'].every(k=>integer(c[k]))||
    !(c.ownerGcThrough===-1||integer(c.ownerGcThrough))||c.actionGcThrough>c.actionsDropped||
    !(c.inheritedActionAt===null||Number.isFinite(c.inheritedActionAt)&&c.inheritedActionAt>=0)||
    c.allowance?.base?.scope!==c.scope||(b.baseLimit!==undefined&&c.allowance?.base?.limit!==b.baseLimit))throw Error('invalid_continuous_ledger');
  allowance.validate(c.allowance);return c;
}
function pruneActions(s){
  while(s.actions.length>100){const a=s.actions[0];
    if(a.status!=='reply_received_effect_unverified'||a.startedMs===null||s.updatedMs-a.startedMs<5000)throw Error('cannot_retire_open_action');
    s.actions.shift();s.continuous.actionsDropped++;
  }
}
function gc(s,store,owned){
  const c=s.continuous;
  const del=k=>{if(store.read(owner.HEAD)!==owned)throw Error('retention_head_changed');
    if(store.read(k)!==null&&(store.write(k,null)!==true||store.read(k)!==null))throw Error('retention_delete_failed');};
  // The already-committed index no longer references these pages.
  while(c.actionGcThrough<c.actionsDropped){del(owner.pageKey(s.runId,c.actionGcThrough+1));c.actionGcThrough++;}
  // A long offline interval can skip many admission slots. Bound cleanup work
  // per batch; retain the cursor so a later batch continues without a stall.
  let retired=0;
  while(c.ownerGcThrough<s.generation-2&&retired++<64){
    const g=c.ownerGcThrough+1,raw=store.read(owner.key(g,'state'));
    // Retain earlier completed runs for the control-plane export retention.
    if(raw!==null){const old=owner.parse(raw);
      if(old.runId!==s.runId){c.ownerGcThrough=g;continue;}
      if(!old.closed&&!(integer(old.sessionDeadlineMs)&&s.sessionStartedMs>=old.sessionDeadlineMs))throw Error('cannot_retire_live_owner');
    }
    for(const suffix of ['state','race','door'])del(owner.key(g,suffix));c.ownerGcThrough=g;
  }
}
module.exports={validateState,validateBinding,fresh,pruneActions,gc};

};
__factories["src/target-set"]=function(module,exports,require){
'use strict';
// One API read, isolated policy state per endpoint, one shared action budget.
const {Pipeline}=require('./pipeline');
const {MAX_TARGETS,targetRules,matchesTarget}=require('./autonomous/jobs');
const {endpoint}=require('./core/adapter');
const {ABSENT}=require('./policy/wait-sampling');
const snapshots=require('./autonomous/snapshot');
const scope=(b,r)=>({host:r.host,port:r.port,deviceName:b.deviceName});
function actionSummary(base){
  const {actionAt,old,resumed,rescues}=base.review;
  return {own:base.own,review:{actionAt,old,resumed,rescues}};
}
class TargetSet{
  constructor(profile,b){
    if(new.target===TargetSet&&b.targets?.some(r=>r.hostPattern))return new PatternTargets(profile,b);
    this.isTargetSet=true;this.profile=profile;this.rules=targetRules(b);this.deviceName=b.deviceName;
    this.pipelines=this.rules.map(r=>{const p=new Pipeline(profile,scope(b,r),r.slowBps);p.explicitScope=true;return p;});
    this.active=0;this.cursor=0;this.lastActionId=0;this.globalActionAt=null;this.globalLastClock=null;
    this.frames=[];this.decisions=[];this.periodMs=100;
    const self=this;
    this.sampling={resetCadence(){for(const p of self.pipelines)p.sampling?.resetCadence();self.periodMs=100;},
      seedLastTarget(ms){for(const p of self.pipelines)p.sampling?.seedLastTarget?.(ms);},
      lost(){for(const p of self.pipelines)p.sampling?.lost();},
      next(f,p,pending){let period=ABSENT;
        for(let i=0;i<self.pipelines.length;i++)period=Math.min(period,self.pipelines[i].sampling.next(
          self.frames[i],self.pipelines[i],pending));
        for(const p of self.pipelines)p.sampling.periodMs=period;
        self.periodMs=period;return period;}};
  }
  get current(){return this.pipelines[this.active];}
  get detector(){return this.current.detector;}
  get gate(){return this.current.gate;}
  get review(){return this.current.review;}
  get replacement(){return this.current.replacement;}
  get slowBps(){return this.rules[this.active].slowBps;}
  get own(){return this.pipelines[this.lastActionId].own;}
  enableWaitSampling(){for(const p of this.pipelines)if(!p.sampling)p.enableWaitSampling();}
  clearAbsence(){for(const p of this.pipelines)p.clearAbsence();}
  ingest(payload,begin,end,engine){
    this.frames=this.pipelines.map((p,i)=>{
      const rule=this.rules[i];
      const configured=this.isPatternTargets?this.ruleFor(rule.host,rule.port):rule;
      return {...p.ingest(payload,begin,end,engine,configured.playbackPolicy),targetId:rule.id,configuredId:configured.id};
    });
    this.decisions=this.frames.map((f,i)=>this.pipelines[i].consider(f));
    let chosen=-1;
    for(let n=0;n<this.rules.length;n++){const i=(this.cursor+n)%this.rules.length;
      if(this.decisions[i].row){chosen=i;break;}}
    if(chosen<0)chosen=this.frames.findIndex(f=>f.targets.length>0);
    if(chosen<0)chosen=this.cursor;
    this.active=chosen;const f=this.frames[chosen];
    // Aggregate only monotonic traffic totals, never policy speed windows.
    f.point={...f.point,observed_received_bytes:this.frames.reduce((n,x)=>n+x.point.observed_received_bytes,0)};
    f.allTargetCount=this.frames.reduce((n,x)=>n+x.targets.length,0);
    f.sampling={...f.sampling,periodMs:this.periodMs};this.globalLastClock=f.time_s;
    return f;
  }
  consider(f){
    if(f!==this.frames[this.active])throw Error('target_frame_changed');
    const d=this.decisions[this.active];
    return d.row&&this.globalActionAt!==null&&f.time_s-this.globalActionAt<5?
      {row:null,reason:'shared_reconnect_observation'}:d;
  }
  revalidate(first,f,now){
    if(first.targetId!==undefined&&first.targetId!==f.targetId)return {row:null,reason:'target_changed_before_dispatch'};
    if(this.globalActionAt!==null&&f.time_s-this.globalActionAt<5)return {row:null,reason:'shared_reconnect_observation'};
    return this.current.revalidate(first,f,now);
  }
  revalidateTarget(index,first,now){
    const f=this.frames[index],p=this.pipelines[index];
    if(!f||!p||(first.targetId!==undefined&&first.targetId!==f.targetId))
      return {row:null,reason:'target_changed_before_dispatch'};
    if(this.globalActionAt!==null&&f.time_s-this.globalActionAt<5)return {row:null,reason:'shared_reconnect_observation'};
    return p.revalidate(first,f,now);
  }
  afterAction(a,t){
    if(a.targetId!==this.rules[this.active].id)throw Error('action_target_mismatch');
    this.current.afterAction(a,t);this.lastActionId=this.active;this.globalActionAt=t/1000;this.globalLastClock=t/1000;
    // Fair selection when several independent endpoints remain slow.
    this.cursor=(this.active+1)%this.rules.length;
  }
  rebaseline(t,fn){this.pipelines=this.pipelines.map(p=>fn(p,t));this.periodMs=100;return this;}
  capture(){
    const pipelines=this.pipelines.map(snapshots.capture),base=pipelines[this.lastActionId];
    return {...actionSummary(base),targetSet:{version:2,profile:this.profile,rules:this.rules,deviceName:this.deviceName,
      active:this.active,cursor:this.cursor,lastActionId:this.lastActionId,globalActionAt:this.globalActionAt,
      globalLastClock:this.globalLastClock,pipelines}};
  }
  static restore(x){
    const m=x.targetSet,integer=n=>Number.isSafeInteger(n)&&n>=0;
    if(!m||Object.keys(m).sort().join()!=='active,cursor,deviceName,globalActionAt,globalLastClock,lastActionId,pipelines,profile,rules,version'||
      ![1,2].includes(m.version)||m.profile!=='continuous-v1'||!Array.isArray(m.pipelines)||
      !Array.isArray(m.rules)||m.rules.some(r=>!r?.host)||m.pipelines.length!==m.rules.length||
      ![m.active,m.cursor,m.lastActionId].every(n=>integer(n)&&n<m.rules.length)||
      ![m.globalActionAt,m.globalLastClock].every(n=>n===null||Number.isFinite(n)&&n>=0)||
      m.globalActionAt!==null&&(m.globalLastClock===null||m.globalActionAt>m.globalLastClock))throw Error('invalid_target_snapshot');
    const p=new TargetSet(m.profile,{targets:m.rules,host:m.rules[0].host,deviceName:m.deviceName});
    p.pipelines=m.pipelines.map((s,i)=>{
      if(s.targetSet||s.continuous!==true||!s.review||JSON.stringify(s.scope)!==JSON.stringify(scope(m,m.rules[i]))||s.slowBps!==m.rules[i].slowBps)
        throw Error('target_snapshot_scope_changed');
      return snapshots.restore(s);
    });
    Object.assign(p,{active:m.active,cursor:m.cursor,lastActionId:m.lastActionId,
      globalActionAt:m.globalActionAt,globalLastClock:m.globalLastClock});
    const {targetSet,...base}=x;
    const last=m.pipelines[m.lastActionId],expected=m.version===1?last:actionSummary(last);
    if(JSON.stringify(base)!==JSON.stringify(expected)||p.own.actionAt!==p.globalActionAt||
      p.pipelines.some(q=>q.own.actionAt!==null&&(p.globalActionAt===null||q.own.actionAt>p.globalActionAt)))
      throw Error('target_snapshot_action_clock');
    return p;
  }
}
function instanceId(rule,host){
  let hash=2166136261;for(const c of host+':'+rule.port){hash^=c.charCodeAt(0);hash=Math.imul(hash,16777619);}
  return rule.id.slice(0,20)+'-'+(hash>>>0).toString(16).padStart(8,'0');
}
class PatternTargets extends TargetSet{
  constructor(profile,b){
    const configured=targetRules(b);
    // The primary owns the initial clock. Instantiate all other endpoints on use
    // so a newly configured host cannot displace a saved host during handoff.
    super(profile,{...b,targets:[configured[0]]});
    this.isPatternTargets=true;this.configuredRules=configured;this.retiredObservedBytes=0;
  }
  ruleFor(host,port){return this.configuredRules.find(r=>matchesTarget(r,host,port));}
  addHost(host,port,present=new Set()){
    if(this.rules.some(r=>r.host===host&&r.port===port))return true;
    const rule=this.ruleFor(host,port);if(!rule)throw Error('unconfigured_target_host');
    if(this.rules.length>=MAX_TARGETS){
      // Bound memory. Retain the most recent action's policy and all currently
      // present endpoints. The new frame always establishes a fresh baseline.
      const i=this.rules.findIndex((r,i)=>i!==0&&i!==this.lastActionId&&
        !present.has(r.host+':'+r.port));
      if(i<0)return false;
      const evicted=this.pipelines[i];
      if(evicted.sampling?.coarseWait)
        this.evictedWaitExits=(this.evictedWaitExits||0)+1;
      this.retiredObservedBytes+=evicted.detector.s.total;
      this.rules.splice(i,1);this.pipelines.splice(i,1);if(this.lastActionId>i)this.lastActionId--;
      this.active=0;this.cursor=0;
    }
    const id=rule.hostPattern?instanceId(rule,host):rule.id;
    if(this.rules.some(r=>r.id===id))throw Error('target_instance_id_collision');
    const exact={id,host,port,slowBps:rule.slowBps,...(rule.playbackPolicy?{playbackPolicy:rule.playbackPolicy}:{})};
    const p=new Pipeline(this.profile,scope(this,exact),rule.slowBps);p.explicitScope=true;
    if(this.pipelines.every(p=>p.sampling))p.enableWaitSampling();
    this.rules.push(exact);this.pipelines.push(p);return true;
  }
  seed(prior){for(const p of prior){const d=p.detector.p;
    if(this.ruleFor(d.host,d.port))this.addHost(d.host,d.port);}}
  ingest(payload,begin,end,engine){
    this.evictedWaitExits=0;
    const actual=new Map();
    for(const row of payload.requests){
      if(row.local!==true||row.deviceName!==this.deviceName||row.completed!==false||row.failed!==false)continue;
      const dest=endpoint(row.URL);if(dest&&this.ruleFor(dest.host,dest.port))actual.set(dest.host+':'+dest.port,dest);
    }
    const present=new Set(actual.keys());
    const admitted=new Set(this.rules.map(r=>r.host+':'+r.port));
    const candidates=[];
    for(const [key,dest] of actual)if(!admitted.has(key)){
      candidates.push({key,dest,priority:this.configuredRules.indexOf(this.ruleFor(dest.host,dest.port))});
    }
    candidates.sort((a,b)=>a.priority-b.priority||(a.key<b.key?-1:a.key>b.key?1:0));
    let skipped=0;
    for(const {dest} of candidates)if(!this.addHost(dest.host,dest.port,present))skipped++;
    const frame=super.ingest(payload,begin,end,engine);
    frame.skippedHosts=skipped;
    frame.point.observed_received_bytes+=this.retiredObservedBytes;
    return frame;
  }
  capture(){return {...super.capture(),patternTargets:{version:1,configuredRules:this.configuredRules,
    retiredObservedBytes:this.retiredObservedBytes}};}
  static restore(x){
    const {patternTargets,...base}=x;
    if(!patternTargets||Object.keys(patternTargets).sort().join()!=='configuredRules,retiredObservedBytes,version'||patternTargets.version!==1||
      !Number.isSafeInteger(patternTargets.retiredObservedBytes)||patternTargets.retiredObservedBytes<0)
      throw Error('invalid_pattern_snapshot');
    const rules=targetRules({host:patternTargets.configuredRules?.[0]?.host,targets:patternTargets.configuredRules});
    if(!rules.some(r=>r.hostPattern))throw Error('invalid_pattern_snapshot');
    const p=TargetSet.restore(base);
    for(const r of p.rules){const configured=rules.find(c=>matchesTarget(c,r.host,r.port));
      if(!configured||r.slowBps!==configured.slowBps||r.playbackPolicy!==configured.playbackPolicy||
        r.id!==(configured.hostPattern?instanceId(configured,r.host):configured.id))throw Error('pattern_snapshot_scope_changed');}
    if(p.rules[0].id!==rules[0].id||p.rules[0].host!==rules[0].host)
      throw Error('pattern_snapshot_missing_exact_target');
    Object.setPrototypeOf(p,PatternTargets.prototype);p.isPatternTargets=true;p.configuredRules=rules;
    p.retiredObservedBytes=patternTargets.retiredObservedBytes;return p;
  }
}
function create(b){
  if(b.targets)return new TargetSet(b.profile,b);
  return new Pipeline(b.profile??null,{host:b.host,port:443,deviceName:b.deviceName});
}
module.exports={TargetSet,PatternTargets,create};

};
__factories["src/autonomous/runtime"]=function(module,exports,require){
'use strict';
const {Pipeline,fingerprint}=require('../pipeline');
const targetSet=require('../target-set');
const {targetRules,matchesTarget}=require('./jobs');
const {endpoint}=require('../core/adapter');
const ownership=require('./ownership');
const snapshots=require('./snapshot');
const evidence=require('./long-evidence');
const diagnostics=require('./diagnostics');
const samplingEvidence=require('./sampling-evidence');
const {FAST,WAIT,ABSENT}=require('../policy/wait-sampling');
const continuous=require('./continuous'),allowance=require('./allowance');
const {explain}=require('../policy/decision-evidence');
const schedule=require('./schedule');
const PERIOD=schedule.periodMs,RESERVE=schedule.reserveMs;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const copy=x=>JSON.parse(JSON.stringify(x));
function validate(b){
  if(b?.profile==='continuous-v1')return continuous.validateBinding(b,validate);
  const keys=['enabled','runId','mode','host','deviceName','expectedBuild','expectedModel','notBeforeMs',
    'latestStartMs','expiresMs','durationMs','referenceMs','tailMs','maxAttempts','diagnostic'];
  if(b&&Object.prototype.hasOwnProperty.call(b,'waitTargetMs'))keys.push('waitTargetMs');
  if(b&&'targets' in b)throw Error('targets_require_continuous_binding');
  const extended=b?.profile==='long-v1';
  if(b&&Object.prototype.hasOwnProperty.call(b,'profile'))keys.push('profile');
  if(!b||Object.keys(b).sort().join()!==keys.sort().join()||b.enabled!==true||
    !/^[a-z0-9-]{16,80}$/.test(b.runId)||!['observe','execute','diagnostic'].includes(b.mode)||
    typeof b.host!=='string'||!b.host.split('.').every(x=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x))||
    b.host.length>253||b.host.indexOf('.')<1||typeof b.deviceName!=='string'||b.deviceName.length<1||b.deviceName.length>64||
    typeof b.expectedBuild!=='string'||!/^\d{1,10}$/.test(b.expectedBuild)||
    typeof b.expectedModel!=='string'||b.expectedModel.length>64||!b.expectedModel.length||
    !['notBeforeMs','latestStartMs','expiresMs','durationMs','referenceMs','tailMs','maxAttempts'].every(k=>integer(b[k]))||
    b.latestStartMs<=b.notBeforeMs||b.latestStartMs-b.notBeforeMs>300000||
    ('profile' in b&&!extended)||
    b.expiresMs<=b.latestStartMs||b.expiresMs-b.notBeforeMs>(extended?86400000:1200000)||
    b.durationMs<5000||b.durationMs>(extended?86400000:900000)||b.referenceMs+b.tailMs>=b.durationMs||
    b.maxAttempts>(extended?schedule.longMaxAttempts:schedule.finiteMaxAttempts)||
    (b.mode==='observe'&&b.maxAttempts!==0)||(b.mode==='execute'&&b.maxAttempts<1)||
    ('waitTargetMs' in b&&(!integer(b.waitTargetMs)||(extended?b.waitTargetMs!==0:b.waitTargetMs<1000||b.waitTargetMs>300000)))||
    (extended&&(b.mode==='diagnostic'||b.expiresMs!==b.notBeforeMs+b.durationMs)))
    throw Error('invalid_configuration');
  if(b.mode==='diagnostic'){
    const d=b.diagnostic;
    if(b.maxAttempts!==1||b.durationMs>60000||!d||Object.keys(d).sort().join()!=='engine,id,started'||
      !integer(d.id)||!integer(d.engine)||!finite(d.started)||d.started<=0)throw Error('invalid_diagnostic_scope');
  }else if(b.diagnostic!==null)throw Error('diagnostic_not_allowed');
  return b;
}
function compact(f){const p=f.point;return [Math.round(f.time_s*1000),f.read_ms,p.main_id,p.phase_rate_Bps,
  p.short_rate_Bps,p.main_delta_bytes,p.state,p.protected,f.startup.remaining_s,f.rearm.window_remaining_s,
  f.targets.map(r=>[r.id,r.inBytes])];}
function validateHandoff(s,b){
  if(s.pipeline.targetSet){
    const m=s.pipeline.targetSet;
    if(JSON.stringify(s.pipeline.patternTargets?.configuredRules??m.rules)!==JSON.stringify(targetRules(b))||m.deviceName!==b.deviceName)throw Error('handoff_target_scope_changed');
  }else if(b.targets)throw Error('handoff_target_state_missing');
  if(s.diagnostics)diagnostics.validate(s.diagnostics);
  if(s.samplingEvidence)samplingEvidence.validate(s.samplingEvidence,s.samples);
  if(s.samplingCounts){const c=s.samplingCounts;
    if(s.samplingWaitPeriodMs!==WAIT||
      ('samplingAbsentPeriodMs' in s&&![1000,ABSENT].includes(s.samplingAbsentPeriodMs))||
      Object.keys(c).sort().join()!=='absent,baselineSamples,fast,waiting'||
      !Object.values(c).every(integer)||Object.values(c).reduce((n,x)=>n+x,0)!==s.samples)
      throw Error('invalid_sampling_counts');}
  if(s.samplingEvidence){const e=s.samplingEvidence,c=s.samplingCounts;
    if(!c||c.baselineSamples!==e.baselineSamples||['fast','waiting','absent'].some((k,i)=>c[k]!==e.totals[i]+e.totals[i+3]))
      throw Error('sampling_evidence_ledger_mismatch');}
  if(s.surgeBuild){
    const v=s.surgeBuild,build=x=>typeof x==='string'&&/^[1-9][0-9]{0,9}$/.test(x);
    if(!build(v.baseline)||!build(v.current)||v.baseline!==b.expectedBuild||Number(v.current)<Number(v.baseline)||
      !integer(v.changes)||!Array.isArray(v.history)||v.history.length!==Math.min(8,v.changes)||
      v.history.some((h,i)=>!build(h.from)||!build(h.to)||Number(h.to)<=Number(h.from)||!integer(h.observedMs)||
        h.observedMs>s.updatedMs||typeof h.rebaselined!=='boolean'||
        i>0&&(h.from!==v.history[i-1].to||h.observedMs<v.history[i-1].observedMs))||
      v.history.length&&v.history.at(-1).to!==v.current)throw Error('invalid_build_history');
  }
  const cont=b.profile==='continuous-v1';
  if(cont){continuous.validateState(s.continuous,b);
    if(s.continuous.ownerGcThrough>s.generation)throw Error('invalid_retention_cursor');
    if(s.continuous.allowance.totalReserved-s.continuous.runBaseTotal!==s.attemptsReserved)throw Error('allowance_action_mismatch');}
  if(s.version!==1||!['samples','candidates','eligible','attemptsReserved','invocations','sessions'].every(k=>integer(s[k]))||
    (b.maxAttempts!==null&&s.attemptsReserved>b.maxAttempts)||s.invocations>s.attemptsReserved||!Array.isArray(s.actions)||
    s.actions.length+(cont?s.continuous.actionsDropped:0)!==s.invocations||!Array.isArray(s.recent)||s.recent.length>64||
    !Array.isArray(s.events)||s.events.length>96||!Array.isArray(s.sessionHistory)||
    ['recentBudgetOmitted','eventsBudgetOmitted'].some(k=>k in s&&!integer(s[k]))||
    s.sessionHistory.length+(s.sessionHistoryDropped||0)!==s.sessions||
    !integer(s.runStartedMs)||!integer(s.updatedMs)||s.updatedMs<s.runStartedMs||
    !(s.originMs===null||integer(s.originMs))||!(s.actionsDisabled===null||s.actionsDisabled==='operator_observe'))
    throw Error('invalid_handoff_ledger');
  const cancelled=s.cancelledReservations??0,cancellations=s.dispatchCancellations??[];
  if(!integer(cancelled)||s.invocations+cancelled!==s.attemptsReserved||
    !Array.isArray(cancellations)||cancellations.length!==Math.min(cancelled,16)||
    cancellations.some((a,i)=>a.sequence!==cancelled-cancellations.length+i+1||!integer(a.reservedMs)||
      !integer(a.cancelledMs)||a.cancelledMs<a.reservedMs||a.cancelledMs>s.updatedMs||a.dispatched!==false||
      typeof a.reason!=='string'||!/^[a-z_]{1,80}$/.test(a.reason)))throw Error('invalid_dispatch_cancellations');
  if(b.profile==='long-v1'||cont){
    evidence.validate(s.longEvidence,s.runStartedMs,s.updatedMs);
    const skips=s.longEvidence.targetCapacitySkips;
    if(skips&&(skips.frames>s.samples||skips.lastSkippedMs>s.updatedMs))throw Error('invalid_long_evidence');
    if(!s.pipeline.review||!integer(s.sessionHistoryDropped)||s.sessionHistory.length>16)
      throw Error('invalid_long_handoff');
  }
  let last=null;
  for(let i=0;i<s.actions.length;i++){
    const a=s.actions[i];
    if(a.sequence!==i+1+(cont?s.continuous.actionsDropped:0)||!integer(a.startedMs)||!integer(a.completedMs)||a.completedMs<a.startedMs||
      a.completedMs>s.updatedMs||a.status!=='reply_received_effect_unverified'||
      (last!==null&&a.startedMs-last<5000))throw Error('unsafe_handoff_action');
    last=a.startedMs;
  }
  if(s.invocations!==s.actions.length+(cont?s.continuous.actionsDropped:0)||s.pipeline?.own?.actionAt!==(last===null?(cont?s.continuous.inheritedActionAt:null):last/1000))
    throw Error('handoff_action_clock_mismatch');
  if(b.profile==='long-v1'||cont){
    const r=s.pipeline.review,a=s.actions.at(-1);
    if(r.actionAt!==(last===null?(cont?s.continuous.inheritedActionAt:null):last/1000)||
      (a&&(r.old!==fingerprint(a.connection)||
        (a.decision.reason==='stalled_own_successor'&&!r.resumed&&r.rescues!==1))))
      throw Error('handoff_recovery_ledger_mismatch');
  }
}
function start(o){
  const b=o.binding,cont=b?.profile==='continuous-v1';let ended=false,owned=null,state=null,pipeline=null,pending=null,pendingByTarget=new Map(),recentByTarget=new Map(),token=0,lastClock=null,reservedPending=null;
  const done=(reason,extra={})=>o.done({reason,...extra});
  if(!b||b.enabled!==true){done('disabled');return;}
  validate(b);const rules=targetRules(b);
  const prefixes=rules.map(rule=>(rule.host??rule.hostPattern.split('*')[0]).replace(/[.*+?^$(){}|[\]\\]/g,'\\$&'));
  const urlPrefilter=new RegExp('^(?:https://)?(?:'+prefixes.join('|')+')','i');
  if(b.mode!=='observe'&&o.capabilities?.actionsQualified!==true){done('active_build_not_qualified');return;}
  if(!/^[A-Za-z0-9-]{1,80}$/.test(o.sessionId)||!/^[a-f0-9]{64}$/.test(o.codeId))throw Error('invalid_runtime_identity');
  const binding=JSON.stringify(b),store={read:o.readStore,write:(k,v)=>o.writeStore(v,k)};
  const flags={stop:ownership.PREFIX+'-'+b.runId+'-stop',observe:ownership.PREFIX+'-'+b.runId+'-observe'};
  function now(){const t=o.now();if(!integer(t)||(lastClock!==null&&t<lastClock))throw Error('clock_discontinuity');
    lastClock=t;return t;}
  const expiry=b.expiresMs??Number.MAX_SAFE_INTEGER,cap=b.maxAttempts??Number.MAX_SAFE_INTEGER;
  const begin=now();if(begin<b.notBeforeMs){done('outside_run_window');return;}
  const parent=ownership.head(store,!cont),same=parent.state?.runId===b.runId;
  if(parent.state?.continuous&&!cont){done('continuous_budget_requires_scoped_task');return;}
  if(cont&&typeof o.readGrants!=='function')throw Error('continuous_service_required');
  const budgetMarker=ownership.PREFIX+'-continuous-scope';
  if(cont&&!parent.state?.continuous&&store.read(budgetMarker)!==null)throw Error('continuous_budget_missing');
  const recovering=!!(same&&!parent.state.closed&&Number.isSafeInteger(parent.state.sessionDeadlineMs)&&
    begin>=parent.state.sessionDeadlineMs+schedule.takeoverGraceMs);
  if(begin>=expiry&&!recovering&&!(same&&parent.state.closed&&!parent.state.terminal)){done('outside_run_window');return;}
  const runKey=ownership.PREFIX+'-'+b.runId+'-root';
  if(!same&&store.read(runKey)!==null){done('run_cannot_be_reused');return;}
  if(same&&(parent.state.binding!==binding||parent.state.codeId!==o.codeId)){done('configuration_changed');return;}
  if(same&&parent.state.terminal){done('run_already_closed');return;}
  if(!same&&begin>b.latestStartMs){done('first_start_expired');return;}
  if(parent.state&&(!parent.state.closed&&!recovering||(!same&&!parent.state.terminal))){done('previous_worker_not_closed');return;}
  if(!same&&store.read(flags.stop)!==null){done('stop_flag');return;}
  if(same&&!recovering&&parent.state.reason!=='normal_yield'){done('unsafe_handoff');return;}
  let recoveryBlocked=false;
  if(recovering){
    const ps=parent.state;
    // Accounting was reserved durably before dispatch. Never replay an uncertain
    // action, even if the transport probably failed before sending it.
    recoveryBlocked=ps.actions.some(a=>a.status!=='reply_received_effect_unverified'||a.completedMs===null);
    ps.sessionHistory.push({sessionId:ps.sessionId,start:ps.sessionStartedMs,end:ps.sessionDeadlineMs,reason:'interrupted_session'});
    if(ps.longEvidence&&ps.sessionHistory.length>16){ps.sessionHistory.shift();ps.sessionHistoryDropped++;}
  }
  if(same){
    if(parent.state.sessions>=(cont?Number.MAX_SAFE_INTEGER:b.profile==='long-v1'?Math.ceil(b.durationMs/PERIOD)+2:16)||begin<parent.state.updatedMs){done('handoff_limit_or_clock');return;}
    if(!recoveryBlocked)validateHandoff(parent.state,b);
    pipeline=snapshots.restore(parent.state.pipeline);
  }else pipeline=cont&&parent.state?.continuous?snapshots.restore(parent.state.pipeline):targetSet.create(b);
  if(cont&&b.targets&&!same){
    const old=pipeline,next=targetSet.create(b),prior=old.isTargetSet?old.pipelines:[old];
    if(next.isPatternTargets)next.seed(prior);
    if(next.isPatternTargets&&old.isPatternTargets)next.retiredObservedBytes=old.retiredObservedBytes;
    for(let i=0;i<next.rules.length;i++){
      const rule=next.rules[i],p=prior.find(p=>p.detector.p.host===rule.host&&p.detector.p.port===rule.port);
      if(!p)continue;
      const oldRule=old.rules?.find(r=>r.host===rule.host&&r.port===rule.port);
      if(p.review&&(p.slowBps!==rule.slowBps||oldRule?.playbackPolicy!==rule.playbackPolicy)){
        delete p.review.s.roles;delete p.review.s.deep;delete p.review.s.matureDip;
        delete p.review.s.establishedMain;delete p.review.s.shortRamp;
        if(!p.review.s.trickle?.used)delete p.review.s.trickle;
      }
      if(p.slowBps!==rule.slowBps){
        p.slowBps=rule.slowBps;p.detector.p.slow_Bps=rule.slowBps;
        p.detector.discardEvidence();p.detector.protect();p.gate.slowBps=rule.slowBps;p.gate.reset();
        if(p.review){p.review.slowBps=rule.slowBps;p.review.s.fast=null;}
      }
      p.scope={host:rule.host,port:rule.port,deviceName:b.deviceName};p.explicitScope=true;next.pipelines[i]=p;
    }
    const last=old.isTargetSet?old.pipelines[old.lastActionId]:old;
    const i=next.rules.findIndex(r=>r.host===last.detector.p.host&&r.port===last.detector.p.port);
    if(i<0)throw Error('inherited_target_missing');
    next.lastActionId=i;next.globalActionAt=last.own.actionAt;next.globalLastClock=last.own.lastClock;pipeline=next;
  }
  if(cont){if(pipeline.isTargetSet)pipeline.enableWaitSampling();if(!pipeline.sampling)pipeline.enableWaitSampling();pipeline.sampling.resetCadence();
    if(same&&finite(parent.state.lastTargetObservedMs))pipeline.sampling.seedLastTarget?.(parent.state.lastTargetObservedMs);}
  const actualBuild=o.surgeBuild??null,previousBuild=parent.state?.surgeBuild?.current??b.expectedBuild;
  if(actualBuild!==null&&(!/^[1-9][0-9]{0,9}$/.test(actualBuild)||
    !/^[1-9][0-9]{0,9}$/.test(previousBuild)||Number(actualBuild)<Number(previousBuild))){
    done('surge_build_rollback');return;
  }
  const buildChanged=actualBuild!==null&&actualBuild!==previousBuild;
  function rebaseline(old,t){
    if(old.isTargetSet)return old.rebaseline(t,rebaseline);
    const p=new Pipeline('continuous-v1',old.scope,old.slowBps),ownPending=old.own.actionAt!==null&&t/1000-old.own.actionAt<5;
    p.explicitScope=old.explicitScope;p.detector.s.total=old.detector.s.total;Object.assign(p.own,old.own);p.enableWaitSampling(old.sampling?.s??null);p.sampling.resetCadence();
    p.review.s={...old.review.s,disarmed:'successor_lost_or_ambiguous',successor:null,previous:null,
      quietAt:null,fast:null,hadTarget:ownPending,emptyAt:null,emptyLast:null,entryAt:null};
    delete p.review.s.postActionSeen;delete p.review.s.siblingFast;delete p.review.s.fastHistory;
    delete p.review.s.roles;delete p.review.s.deep;delete p.review.s.matureDip;
    delete p.review.s.establishedMain;delete p.review.s.shortRamp;
    if(!p.review.s.trickle?.used)delete p.review.s.trickle;
    if(ownPending)p.startup.afterAction(old.own.actionAt);
    return p;
  }
  if(cont&&buildChanged)pipeline=rebaseline(pipeline,begin);
  const sessionStart=begin,sessionDeadline=Math.min(expiry,Math.floor(begin/PERIOD)*PERIOD+PERIOD-RESERVE);
  // A final sub-second slice needs only a metadata closure, not another read.
  // Keep the old refusal for a short *non-final* cron slice.
  const finalShortSlice=same&&(b.profile==='long-v1'||cont)&&expiry>=begin&&
    expiry-begin<1000&&expiry-sessionDeadline<=RESERVE;
  if(begin<expiry&&!recovering&&sessionDeadline-begin<1000&&!finalShortSlice){done('insufficient_session_budget');return;}
  const claim=ownership.begin(store,parent,b.runId,o.sessionId,o.codeId,h=>{
    if(cont&&!parent.state?.continuous){
      const marker=JSON.stringify({scope:b.budgetScope,host:b.host,device:b.deviceName});
      if(store.read(budgetMarker)!==null||store.write(budgetMarker,marker)!==true||store.read(budgetMarker)!==marker)
        throw Error('continuous_bootstrap_unconfirmed');
    }
    if(!same){
      if(store.read(runKey)!==null||store.write(runKey,JSON.stringify(h))!==true)
        throw Error('run_root_write_failed');
    }
    const fresh={version:1,binding,runStartedMs:begin,originMs:null,sessions:0,sessionHistory:[],samples:0,
      candidates:0,eligible:0,attemptsReserved:0,invocations:0,actions:[],events:[],recent:[],gateReasons:{},
      states:{},maxReadMs:0,maxIntervalMs:0,lastSampleMs:null,streamId:cont?parent.state?.streamId??null:null,actionsDisabled:null,
      lastSuccessfulReadMs:null,readFailures:0,readErrors:0,recoveries:0,lastFault:null,
      diagnostics:diagnostics.fresh()};
    if(b.profile==='long-v1'||cont)Object.assign(fresh,{originMs:begin,sessionHistoryDropped:0,longEvidence:evidence.fresh()});
    if(cont)fresh.continuous=same?null:continuous.fresh(b,parent.state,begin);
    if(cont&&b.targets)fresh.longEvidence.lastObservedBytes=(pipeline.retiredObservedBytes??0)+
      pipeline.pipelines.reduce((n,p)=>n+p.detector.s.total,0);
    const s=same?copy(parent.state):fresh;
    if(!s.diagnostics)s.diagnostics=diagnostics.fresh();
    if(recovering)diagnostics.fault(s.diagnostics,'session_interrupted',s,begin,'interrupted_session',
      {previousDeadlineMs:s.sessionDeadlineMs});
    return {...s,...h,closed:false,terminal:false,reason:null,updatedMs:begin,sessionStartedMs:begin,
      sessionDeadlineMs:sessionDeadline,recoveries:(s.recoveries||0)+(recovering?1:0),
      lastFault:recovering?'interrupted_session':s.lastFault,sessions:s.sessions+1,phase:'starting',pipeline:snapshots.capture(pipeline)};
  },recovering?begin:null,cont&&same?{now}:null,evidence.encodeRoot);
  if(!claim.accepted){done(claim.reason);return;}
  owned=claim.header;state=claim.state;
  if(pipeline.isTargetSet&&state.recentTargetId&&Array.isArray(state.recent)&&state.recent.length)
    recentByTarget.set(state.recentTargetId,state.recent.slice());
  if(cont&&parent.value&&state.generation>parent.value.generation+1)
    event('admission_slots_skipped',{fromGeneration:parent.value.generation,
      toGeneration:state.generation,skipped:state.generation-parent.value.generation-1});
  if(cont&&!state.samplingCounts){state.samplingCounts={baselineSamples:state.samples,fast:0,waiting:0,absent:0};
    state.samplingWaitPeriodMs=WAIT;}
  if(cont)state.samplingAbsentPeriodMs=ABSENT;
  const samplingLog=cont?new samplingEvidence.SamplingEvidence(state):null;
  if(actualBuild!==null){
    if(!state.surgeBuild)state.surgeBuild={baseline:b.expectedBuild,current:previousBuild,changes:0,history:[]};
    if(buildChanged){
      state.surgeBuild.changes++;
      state.surgeBuild.history.push({observedMs:begin,from:previousBuild,to:actualBuild,rebaselined:cont});
      state.surgeBuild.history=state.surgeBuild.history.slice(-8);
    }
    state.surgeBuild.current=actualBuild;
  }
  if(state.longEvidence)state.longEvidence.generations.push(state.generation);
  const encode=ownership.writer(store);
  let nextCheckpoint=begin+schedule.checkpointMs,signalCheck=null,cachedStop=null,cachedObserve=null,lastFrame=null;
  let observedEngine=null,lastPersistedMs=begin,grantCheck=null,lastCapacityEventMs=null;
  function event(type,fields={}){state.events.push({atMs:now(),type,...fields});if(state.events.length>96)state.events.shift();}
  function signals(force=false){
    const t=now();if(force||signalCheck===null||t-signalCheck>=1000){
      cachedStop=store.read(flags.stop);cachedObserve=store.read(flags.observe);signalCheck=t;
      if(cont&&(grantCheck===null||t-grantCheck>=1000)){
        state.continuous.allowance=allowance.sync(state.continuous.allowance,o.readGrants(),t);grantCheck=t;}}
    if(cachedObserve!==null)state.actionsDisabled='operator_observe';
    return cachedStop!==null;
  }
  function persist(){
    const pStart=o.now();
    if(store.read(ownership.HEAD)!==owned)throw Error('ownership_changed');
    if(cont)continuous.pruneActions(state);
    state.pipeline=snapshots.capture(pipeline);state.updatedMs=now();
    if(state.longEvidence){
      for(const a of state.actions)if(!a.__sealedExcerpt&&!a.detailRef)evidence.boundAction(a);
    }
    if(cont)evidence.notePersistStart(state,state.updatedMs);
    const raw=evidence.encodeRoot(state,encode);
    const k=ownership.key(state.generation,'state');
    if(store.write(k,raw)!==true||store.read(k)!==raw)throw Error('state_write_failed');
    lastPersistedMs=state.updatedMs;
    if(cont)evidence.notePersistDuration(state,state.updatedMs,o.now()-pStart);
  }
  function finish(reason,handoff=false){
    if(ended)return;ended=true;token++;pending=null;pendingByTarget.clear();
    if(reservedPending)cancelReservation('session_ended',false);
    samplingLog?.close('session_boundary',o.now());
    if(state.longEvidence)evidence.flush(state);
    state.closed=true;state.terminal=!handoff;state.reason=reason;state.phase=handoff?'handoff':'ended';
    state.endedMs=o.now();state.sessionHistory.push({sessionId:o.sessionId,start:sessionStart,end:state.endedMs,reason});
    if(state.longEvidence&&state.sessionHistory.length>16){state.sessionHistory.shift();state.sessionHistoryDropped++;}
    state.events.push({atMs:state.endedMs,type:'session_closed',reason});if(state.events.length>96)state.events.shift();let saved=false;
    try{
      if(diagnostics.isFault(reason)){
        if(cont)state.continuous.faultLocked=true;
        state.lastFault=reason;
        diagnostics.fault(state.diagnostics,'terminal_fault',state,state.endedMs,reason,
          {lastCheckpointMs:lastPersistedMs,observedEngine});
      }
      persist();if(cont){continuous.gc(state,store,owned);persist();}
      else if(state.longEvidence){evidence.retire(state,store,owned,handoff?2:1);persist();}saved=true;
    }
    catch(_){/* Incomplete ownership remains blocked. Never reset the splitter. */}
    done(reason,{saved,closed:true,terminal:state.terminal,samples:state.samples,invocations:state.invocations});
  }
  function guard(fn){if(ended)return;try{fn();}catch(e){finish(e&&/^[a-z_]{1,80}$/.test(e.message)?e.message:'runtime_error');}}
  function later(fn,delay){o.schedule(()=>guard(fn),Math.max(1,delay));}
  function yieldOrFinish(){
    // A wall-clock deadline can coincide with a cron boundary. Close in the
    // final 300 ms reserve instead of leaving a handoff nobody may resume.
    const final=(b.profile==='long-v1'||cont)&&expiry-sessionDeadline<=RESERVE;
    finish(final?'trial_complete':'normal_yield',!final);
  }
  function phase(t){
    if(state.originMs===null)return 'awaiting_download';
    const elapsed=t-state.originMs;return elapsed<b.referenceMs?'reference':elapsed<(b.durationMs??Number.MAX_SAFE_INTEGER)-b.tailMs?'actions':
      elapsed<(b.durationMs??Number.MAX_SAFE_INTEGER)?'tail':'ended';
  }
  function mayAct(reserved=false){
    // signals can advance the durable allowance clock. Admission must use time
    // read after that refresh, never the earlier measurement timestamp.
    const stopped=signals(true),t=now();return !stopped&&!ended&&o.capabilities?.actionsQualified===true&&b.mode!=='observe'&&
    !state.actionsDisabled&&(reserved?state.attemptsReserved<=cap:state.attemptsReserved<cap)&&
    (!cont||(!state.continuous.faultLocked&&(reserved||allowance.available(state.continuous.allowance,t))))&&phase(t)==='actions'&&
    t<expiry&&t<sessionDeadline&&store.read(ownership.HEAD)===owned;}
  function record(f){
    if(pipeline.isTargetSet){
      const last=state.actions.at(-1),i=pipeline.rules.findIndex(r=>r.id===last?.targetId);
      if(i>=0&&i!==pipeline.active){
        const ownFrame=pipeline.frames[i],a=last,replacement=pipeline.pipelines[i].replacement,row=compact(ownFrame);
        if(replacement&&a.startedMs!==null){
          if(a.effectConfirmedMs===null&&replacement.absent>=2&&replacement.growing.size>0){
            a.effectConfirmedMs=ownFrame.received_ms;a.successors=[...replacement.growing];}
          const main=ownFrame.targets.find(r=>r.id===ownFrame.point.main_id);
          if(a.firstThresholdMs===null&&main&&replacement.allows(main)&&ownFrame.point.reliable_read&&
            ownFrame.point.phase_rate_Bps>=pipeline.rules[i].slowBps&&
            (!cont||(ownFrame.received_ms-a.startedMs<=30000&&(a.followupEndMs===null||ownFrame.received_ms<a.followupEndMs))))
            a.firstThresholdMs=ownFrame.received_ms;
          if(row[0]>a.startedMs&&row[0]-a.startedMs<=30000&&
            (a.followupEndMs===null||row[0]<a.followupEndMs)&&a.followup.length<102&&
            (!a.followup.length||row[0]-a.followup.at(-1)[0]>=390))a.followup.push(row);
        }
      }
    }
    const row=compact(f);
    if(pipeline.isTargetSet){
      const activeIds=new Set(pipeline.rules.map(r=>r.id));
      for(const k of recentByTarget.keys())if(!activeIds.has(k))recentByTarget.delete(k);
      for(const tf of pipeline.frames){
        let buf=recentByTarget.get(tf.targetId);
        if(!buf){buf=[];recentByTarget.set(tf.targetId,buf);}
        buf.push(compact(tf));if(buf.length>64)buf.shift();
      }
    }
    if(f.targetId&&state.recentTargetId!==f.targetId){state.recent=[];state.recentTargetId=f.targetId;}
    state.recent.push(row);if(state.recent.length>64)state.recent.shift();
    const a=state.actions.at(-1),replacement=pipeline.replacement;
    const sameTarget=!f.targetId||a?.targetId===f.targetId;
    if(a&&sameTarget&&a.startedMs!==null&&replacement){
      if(a.effectConfirmedMs===null&&replacement.absent>=2&&replacement.growing.size>0){
        a.effectConfirmedMs=f.received_ms;a.successors=[...replacement.growing];event('replacement_observed',{sequence:a.sequence});}
      const main=f.targets.find(r=>r.id===f.point.main_id);
      if(a.firstThresholdMs===null&&main&&replacement.allows(main)&&f.point.reliable_read&&f.point.phase_rate_Bps>=pipeline.slowBps&&
        (!cont||(f.received_ms-a.startedMs<=30000&&(a.followupEndMs===null||f.received_ms<a.followupEndMs))))
        a.firstThresholdMs=f.received_ms;
    }
    for(const a of state.actions){
      if(a.detailRef||(f.targetId&&a.targetId!==f.targetId)||a.startedMs===null||row[0]<=a.startedMs||row[0]-a.startedMs>(state.longEvidence?30000:20000)||
        (a.followupEndMs!==null&&row[0]>=a.followupEndMs))continue;
      if(a.followup.length<102&&(!a.followup.length||row[0]-a.followup.at(-1)[0]>=(state.longEvidence?390:190)))a.followup.push(row);
    }
  }
  function diagnostic(f){
    const d=b.diagnostic,p=f.point,r=f.targets.find(r=>r.id===d.id&&r.started===d.started&&r.engine===d.engine);
    if(!r||p.main_id!==r.id||!f.unique_main||p.reliable_read!==true||p.protected||p.state!=='DOWNLOAD'||
      !(p.main_delta_bytes>0&&p.main_delta_bytes>=p.current_growth_floor_bytes)||
      !f.startup.startup_permits_retry||!f.rearm.retry_allowed)return {row:null,reason:'diagnostic_waiting_exact_active_main'};
    return {row:r,reason:'explicit_single_diagnostic_not_low_speed'};
  }
  function cancelReservation(reason,save=true){
    if(!reservedPending)return;
    const a=reservedPending.a,t=save?now():Math.max(o.now(),lastClock??0,reservedPending.a.reservedMs);
    if(a.startedMs!==null||a.completedMs!==null||state.actions.at(-1)!==a)throw Error('cannot_cancel_dispatched_action');
    // Keep the consumed reservation and its monotonic quota sequence. No refund
    // or replay of an unknown dispatch. Only this live owner can prove no call.
    state.actions.pop();state.cancelledReservations=(state.cancelledReservations??0)+1;
    if(!state.dispatchCancellations)state.dispatchCancellations=[];
    state.dispatchCancellations.push({sequence:state.cancelledReservations,reservedMs:a.reservedMs,cancelledMs:t,
      reason,dispatched:false,allowance:a.allowance??null});
    if(state.dispatchCancellations.length>16)state.dispatchCancellations.shift();
    event('dispatch_cancelled',{reason});reservedPending=null;pending=null;pendingByTarget.clear();
    if(save)persist();
  }
  function dispatchReserved(f,d,first){
    const a=reservedPending.a;
    const revised=reservedPending.rechecks>0?{point:f.point,startup:f.startup,rearm:f.rearm,reason:d.reason,explanation:explain(pipeline,f,d,first)}:null;
    const allowed=mayAct(true),t=now();
    if(!allowed||(a.allowance?.kind==='grant'&&t>=a.allowance.expiresMs)||t>=sessionDeadline||t>=expiry){
      cancelReservation('admission_changed');later(tick,100);return;}
    if(t-f.received_ms<0)throw Error('clock_discontinuity');
    if(t-f.received_ms>250){
      if(reservedPending.rechecks>=1){cancelReservation('fresh_measurement_unavailable');later(tick,100);return;}
      reservedPending.rechecks++;event('dispatch_refresh_required',{measurementAgeMs:t-f.received_ms});
      pending=null;pendingByTarget.clear();later(tick,1);return;
    }
    a.dispatchEvidence={receivedMs:f.received_ms,measurementAgeMs:t-f.received_ms,
      refreshed:reservedPending.rechecks>0,reservationToDispatchMs:t-a.reservedMs};
    if(reservedPending.rechecks>0){
      a.decision=revised;
      a.before.push(compact(f));a.before=a.before.slice(-33);
    }
    const prev=state.actions.at(-2);if(prev)prev.followupEndMs=t;
    a.startedMs=t;state.invocations++;reservedPending=null;
    samplingLog?.close('action',t);pipeline.afterAction(a,t);pending=null;pendingByTarget.clear();
    const generation=++token;let replied=false;
    later(()=>{if(!replied&&generation===token)finish('kill_result_unknown_no_retry');},1000);
    try{o.api('POST','/v1/requests/kill',{id:d.row.id},reply=>guard(()=>{
      if(replied||generation!==token)return;replied=true;a.completedMs=now();
      if(!reply||typeof reply!=='object'||Array.isArray(reply)||reply.error){finish('kill_reply_unknown_no_retry');return;}
      a.status='reply_received_effect_unverified';event('kill_reply',{sequence:a.sequence});persist();later(tick,100);
    }));}catch(_){finish('kill_exception_unknown_no_retry');}
  }
  function action(f,d,first){
    if(!mayAct())return false;
    const recentRows=(pipeline.isTargetSet&&f.targetId)
      ?(recentByTarget.get(f.targetId)??(state.recentTargetId===f.targetId?state.recent:[]))
      :state.recent;
    const before=[];for(const r of recentRows)if(!before.length||r[0]-before.at(-1)[0]>=190)before.push(r);
    const a={sequence:state.invocations+1,...(f.targetId?{targetId:f.targetId}:{}),connection:{...d.row},pre_action_targets:f.targets,
      reservedMs:now(),startedMs:null,completedMs:null,status:'reserved_unknown',kind:b.mode,
      decision:{point:f.point,startup:f.startup,rearm:f.rearm,reason:d.reason,
        explanation:explain(pipeline,f,d,first)},before:before.slice(-33),
      followup:[],followupEndMs:null,effectConfirmedMs:null,firstThresholdMs:null,successors:[]};
    const prevActions=state.actions.length,prevReserved=state.attemptsReserved,prevEvents=state.events.length;
    const prevAllowance=cont?copy(state.continuous.allowance):null;
    if(cont){const reservation=allowance.reserve(state.continuous.allowance,now());
      if(!reservation.allowed)return false;state.continuous.allowance=reservation.next;a.allowance=reservation.source;}
    state.actions.push(a);state.attemptsReserved++;event('action_reserved',{sequence:a.sequence});
    try{persist();}
    catch(err){
      // Encoding/bounding rejections happen strictly before store.write and dispatch.
      if(err&&['evidence_capacity','action_record_capacity'].includes(err.message)){
        state.actions.length=prevActions;state.attemptsReserved=prevReserved;state.events.length=prevEvents;
        if(cont)state.continuous.allowance=prevAllowance;
      }
      throw err;
    }
    // Set this only AFTER durable confirmation. Failed/unknown writes remain
    // reserved_unknown and can never enter the proven-no-dispatch path.
    reservedPending={a,first:{row:d.row,reason:d.reason,receivedMs:f.received_ms,...(f.targetId?{targetId:f.targetId}:{})},rechecks:0};
    dispatchReserved(f,d,first);
    return true;
  }
  function readFailure(reason){
    if(reservedPending)cancelReservation('refresh_read_failed');
    pipeline.sampling?.lost();
    if(cont)pipeline.clearAbsence?.();
    samplingLog?.close('read_failure',now());
    pending=null;pendingByTarget.clear();state.readFailures=(state.readFailures||0)+1;state.readErrors=(state.readErrors||0)+1;
    state.lastFault=reason;event('read_failed',{reason,consecutive:state.readFailures});
    diagnostics.fault(state.diagnostics,'read_failure',state,now(),reason,{lastCheckpointMs:lastPersistedMs});
    // Every retry occurs after a genuine >0.5 s gap. Existing ingest quarantine
    // rebuilds the speed baseline; own-action clocks and rescue budget survive.
    if(state.readFailures>schedule.readRetryMs.length){finish('read_retry_exhausted');return;}
    persist();later(tick,schedule.readRetryMs[state.readFailures-1]);
  }
  function tick(){
    const t=now();if(store.read(ownership.HEAD)!==owned){finish('ownership_changed');return;}
    if(signals()){finish('operator_stop');return;}
    if(t>=expiry||phase(t)==='ended'){finish('trial_complete');return;}
    if(state.originMs===null&&t-state.runStartedMs>=(b.waitTargetMs??120000)){finish('no_target_within_wait_budget');return;}
    if(t>=sessionDeadline){yieldOrFinish();return;}
    const generation=++token;let replied=false;
    later(()=>{if(!replied&&generation===token){replied=true;token++;readFailure('read_timeout');}},schedule.readTimeoutMs);
    try{o.api('GET','/v1/requests/active',null,payload=>guard(()=>{
      if(replied||generation!==token)return;replied=true;const end=now();
      if(end>=expiry||phase(end)==='ended'){finish('trial_complete');return;}
      if(end>=sessionDeadline){yieldOrFinish();return;}
      if(!payload||!Array.isArray(payload.requests)){readFailure('invalid_requests_shape');return;}
      state.readFailures=0;
      if(payload.requests.length>10000)throw Error('unexpected_response_size_or_shape');
      const relevant=[],idCounts=new Map();
      for(const r of payload.requests){
        if(r&&typeof r==='object'&&r.id!==undefined)idCounts.set(r.id,(idCounts.get(r.id)||0)+1);
        if(!r||r.local!==true||r.deviceName!==b.deviceName||r.completed!==false||r.failed!==false)continue;
        if(typeof r.URL!=='string'||!urlPrefilter.test(r.URL))continue;
        const dest=endpoint(r.URL);
        if(dest&&rules.some(rule=>matchesTarget(rule,dest.host,dest.port)))relevant.push(r);
      }
      for(const r of relevant){
        if(!['TCP','HTTPS'].includes(r.method))throw Error('unexpected_target_transport');
        fingerprint({id:r.id,inBytes:r.inBytes,started:r.startDate,engine:r.engineIdentifier});
        if(idCounts.get(r.id)!==1)throw Error('ambiguous_identity');
      }
      const engineIds=new Set(relevant.map(r=>r.engineIdentifier));
      if(relevant.length&&engineIds.size!==1)throw Error('ambiguous_stream_identity');
      observedEngine=relevant.length?[...engineIds][0]:null;
      if(state.streamId===null)state.streamId=observedEngine;
      if(observedEngine!==null&&observedEngine!==state.streamId){
        if(!cont||b.engineRecovery!=='auto')throw Error('engine_changed');
        diagnostics.fault(state.diagnostics,'engine_rebaseline',state,end,'engine_changed_rebaseline',
          {observedEngine,lastCheckpointMs:lastPersistedMs});
        pipeline=rebaseline(pipeline,end);
        state.streamId=observedEngine;pending=null;pendingByTarget.clear();state.recent=[];recentByTarget.clear();
      }
      const f=pipeline.ingest({requests:relevant},t,end,state.streamId??undefined);lastFrame=f;
      if(pipeline.isPatternTargets){
        const edge=evidence.capacityFrame(state.longEvidence,f.skippedHosts,end);
        if(edge&&(lastCapacityEventMs===null||end-lastCapacityEventMs>=5000)){event(edge);lastCapacityEventMs=end;}
      }
      const identityFrames=(pipeline.isTargetSet?pipeline.frames:[f]).filter(x=>x.identityRebaseline);
      if(identityFrames.length){
        pending=null;pendingByTarget.clear();
        for(const x of identityFrames){
          diagnostics.fault(state.diagnostics,'identity_rebaseline',state,end,'connection_identity_rebaselined',
            {observedEngine,lastCheckpointMs:lastPersistedMs,identity:{targetId:x.targetId??null,...x.identityRebaseline}});
          const a=state.actions.at(-1);
          if(a&&(!x.targetId||a.targetId===x.targetId)&&a.startedMs!==null&&a.followupEndMs===null)a.followupEndMs=end;
        }
        state.recent=[];recentByTarget.clear();
        if(pipeline.isTargetSet)for(const x of identityFrames)samplingLog?.close('identity_changed',end,x.targetId??'default');
        else samplingLog?.close('identity_changed',end);
        // A reservation may be waiting on its final freshness read. We know
        // this owner has not dispatched it; cancel without refund or replay.
        if(reservedPending){cancelReservation('identity_changed_before_dispatch',false);persist();}
        // Ordinary identity churn uses the existing checkpoint cadence, not
        // an extra storage transaction on every sample.
      }
      diagnostics.gap(state.diagnostics,state,state.lastSuccessfulReadMs??null,end,
        state.samples===(same?parent.state.samples:0)?(recovering?'interrupted_handoff':same?'normal_handoff':'same_session'):'same_session',
        state.samples===(same?parent.state.samples:0)&&same?parent.state.updatedMs:lastPersistedMs);
      state.lastSuccessfulReadMs=end;
      state.samples++;state.maxReadMs=Math.max(state.maxReadMs,f.read_ms);
      if(cont){const priorPeriod=f.sampling.periodMs;
        const cadence=priorPeriod===FAST?'fast':priorPeriod===WAIT?'waiting':priorPeriod===ABSENT?'absent':null;
        if(cadence===null)throw Error('unknown_sampling_cadence');state.samplingCounts[cadence]++;}
      if(state.lastSampleMs!==null)state.maxIntervalMs=Math.max(state.maxIntervalMs,f.time_s*1000-state.lastSampleMs);
      state.lastSampleMs=f.time_s*1000;state.states[f.point.state]=(state.states[f.point.state]||0)+1;
      if(f.point.candidate)state.candidates++;
      if(state.originMs===null&&f.point.reliable_read&&f.point.recently_productive){state.originMs=end;event('download_origin');}
      state.phase=phase(end);state.lastTargetCount=f.allTargetCount??f.targets.length;state.lastTrafficState=f.point.state;
      if(cont){
        if(state.lastTargetCount>0)state.lastTargetObservedMs=Math.round(f.time_s*1000);
        else if(finite(state.lastTargetObservedMs)&&f.time_s*1000-state.lastTargetObservedMs>=5000)state.lastTargetObservedMs=null;
      }
      if(pipeline.isTargetSet)state.targetStatus=pipeline.frames.map((x,i)=>({id:x.targetId,
        host:pipeline.rules[i].host,configuredId:x.configuredId,observedMs:x.received_ms,connections:x.targets.length,state:x.point.state,
        rateBps:x.point.phase_rate_Bps,slowBps:pipeline.rules[i].slowBps,observedBytes:pipeline.pipelines[i].detector.s.total}));
      record(f);
      const d=b.mode==='diagnostic'?diagnostic(f):pipeline.consider(f);
      state.gateReasons[d.reason]=(state.gateReasons[d.reason]||0)+1;if(d.row)state.eligible++;
      samplingLog?.observe(f,d,pipeline);
      if(state.longEvidence)evidence.observe(state,f,d,compact(f),pipeline,{activeReqs:payload.requests.length});
      if(reservedPending){
        const first=reservedPending.first;
        const idx=(pipeline.isTargetSet&&first.targetId)?pipeline.rules.findIndex(r=>r.id===first.targetId):-1;
        const tf=(pipeline.isTargetSet&&first.targetId)?(idx>=0?pipeline.frames[idx]:null):f;
        const checkFirst=cont?{...first,noDefer:true}:first;
        const fresh=!tf?{row:null}:b.mode==='diagnostic'?(d.row&&fingerprint(first.row)===fingerprint(d.row)&&d.row.inBytes>first.row.inBytes?d:{row:null}):
          (pipeline.isTargetSet&&idx>=0?pipeline.revalidateTarget(idx,checkFirst,now()):pipeline.revalidate(checkFirst,tf,now()));
        if(fresh.row){if(pipeline.isTargetSet&&idx>=0)pipeline.active=idx;dispatchReserved(tf,fresh,first);}
        else {cancelReservation('refresh_no_longer_eligible');later(tick,100);}
        return;
      }
      if(cont){
        // Sweep every pending target on every tick so non-active targets never
        // retain stale candidates across WAIT or keep WaitSampling stuck at 10 Hz.
        const entries=[...pendingByTarget.entries()];
        pendingByTarget.clear();
        for(const [tKey,first] of entries){
          const idx=pipeline.isTargetSet?pipeline.rules.findIndex(r=>r.id===tKey):-1;
          const tf=pipeline.isTargetSet?(idx>=0?pipeline.frames[idx]:null):(tKey==='default'?f:null);
          if(!tf){evidence.recordRevalidateReject(state,'target_retired_before_dispatch');continue;}
          const checkNow=now();
          if(checkNow-first.receivedMs>500){evidence.recordRevalidateReject(state,'stale_pending_candidate');continue;}
          if(!mayAct()){evidence.recordRevalidateReject(state,'admission_not_allowed');continue;}
          const fresh=pipeline.isTargetSet?pipeline.revalidateTarget(idx,first,checkNow):pipeline.revalidate(first,tf,checkNow);
          if(fresh.row){
            if(pipeline.isTargetSet)pipeline.active=idx;
            if(action(tf,fresh,first))return;
          }else if(fresh.defer){
            pendingByTarget.set(tKey,first);
          }else evidence.recordRevalidateReject(state,fresh.reason);
        }
        if(d.row&&mayAct()){
          const tKey=f.targetId??'default';
          if(!entries.some(([k])=>k===tKey))
            pendingByTarget.set(tKey,{row:d.row,reason:d.reason,receivedMs:end,...(d.trickleTotal!==undefined?{trickleTotal:d.trickleTotal}:{}),...(f.targetId?{targetId:f.targetId}:{})});
        }
      }else if(d.row&&mayAct()){
        if(pending){
          const first=pending;
          const fresh=b.mode==='diagnostic'?(fingerprint(first.row)===fingerprint(d.row)&&d.row.inBytes>first.row.inBytes?
            d:{row:null,reason:'diagnostic_revalidation_failed'}):pipeline.revalidate(first,f,now());
          pending=null;
          if(fresh.row&&action(f,fresh,first))return;
        }else pending={row:d.row,reason:d.reason,receivedMs:end,...(f.targetId?{targetId:f.targetId}:{})};
      }else pending=null;
      const anyPending=cont?(pendingByTarget.size>0?pendingByTarget.values().next().value:null):pending;
      // Continuous-only adaptive cadence. Revalidation and all recovery
      // stay fast; legacy finite profiles retain their original cadence.
      const period=pipeline.sampling?pipeline.sampling.next(f,pipeline,anyPending):f.targets.length?100:1000;
      samplingLog?.planned(pipeline,end);
      if(end>=nextCheckpoint){persist();nextCheckpoint=end+schedule.checkpointMs;}
      later(tick,Math.min(Math.max(1,t+period-now()),Math.max(1,sessionDeadline-now())));
    }));}catch(_){if(!replied&&generation===token){replied=true;token++;readFailure('read_exception');}}
  }
  guard(()=>{if(recoveryBlocked){finish('interrupted_action_unknown');return;}
    if(begin>=expiry){finish(recovering?'trial_complete_after_interruption':'trial_complete_after_handoff');return;}
    if(finalShortSlice){later(yieldOrFinish,sessionDeadline-now());return;}
    event('session_started',{generation:state.generation});persist();
    if(cont){state.longEvidence.generations=state.longEvidence.generations.slice(-2);continuous.gc(state,store,owned);persist();}
    else if(state.longEvidence){evidence.retire(state,store,owned);persist();}tick();});
  return {inspect:()=>copy(state),lastFrame:()=>lastFrame,stop:()=>finish('local_stop')};
}
module.exports={start,validate,validateHandoff,compact,PERIOD,RESERVE};

};
__factories["src/autonomous/jobs"]=function(module,exports,require){
// Job protocol v2 extension: bounded execute tasks require an independently qualified build.
'use strict';
const owner=require('./ownership');
const schedule=require('./schedule');
const allowance=require('./allowance');
const PERIOD=schedule.periodMs;
const copy=x=>JSON.parse(JSON.stringify(x));
const canonical=x=>x===null||typeof x!=='object'?JSON.stringify(x):Array.isArray(x)?
  '['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join()===keys.split(',').sort().join();
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const id=x=>typeof x==='string'&&/^[a-z0-9-]{16,64}$/.test(x);
function validHost(host){return typeof host==='string'&&host.length<=253&&host.includes('.')&&
  host.split('.').every(x=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x));}
function patternParts(pattern){
  if(typeof pattern!=='string'||pattern.length>253||pattern.split('*').length!==2)return null;
  const [prefix,suffix]=pattern.split('*');
  if(!prefix||prefix.includes('.')||!suffix.includes('.')||!validHost(pattern.replace('*','x')))return null;
  return [prefix,suffix];
}
function matchesTarget(rule,host,port){
  if(port!==rule.port||!validHost(host))return false;
  if(rule.host!==undefined)return host===rule.host;
  const p=patternParts(rule.hostPattern);if(!p||!host.startsWith(p[0])||!host.endsWith(p[1]))return false;
  const middle=host.slice(p[0].length,host.length-p[1].length);
  return /^[a-z0-9-]+$/.test(middle);
}
const MAX_TARGETS=8;
function targetRules(b){
  const rules=b.targets??[{id:'primary',host:b.host,port:443,slowBps:2000000}];
  if(!Array.isArray(rules)||!rules.length||rules.length>MAX_TARGETS)throw Error('invalid_target_rules');
  const ids=new Set();
  for(const r of rules){
    const pattern=r&&'hostPattern' in r;
    const playback=r&&'playbackPolicy' in r;
    if(!exact(r,'id,'+(pattern?'hostPattern':'host')+',port,slowBps'+(playback?',playbackPolicy':''))||
      (playback&&!['dominant-download','mature-download'].includes(r.playbackPolicy))||typeof r.id!=='string'||!/^[a-z][a-z0-9-]{0,31}$/.test(r.id)||
      (pattern?!patternParts(r.hostPattern):!validHost(r.host))||
      !integer(r.port)||r.port<1||r.port>65535||!integer(r.slowBps)||r.slowBps<=40960||r.slowBps>1e9||
      ids.has(r.id))throw Error('invalid_target_rules');
    ids.add(r.id);
  }
  if(rules[0].host!==b.host||rules[0].port!==443)throw Error('primary_target_required');
  for(let i=0;i<rules.length;i++)for(let j=0;j<i;j++){
    const a=rules[i],b=rules[j];if(a.port!==b.port)continue;
    let overlap=a.host?matchesTarget(b,a.host,a.port):b.host?matchesTarget(a,b.host,b.port):false;
    if(!a.host&&!b.host){const x=patternParts(a.hostPattern),y=patternParts(b.hostPattern);
      overlap=(x[0].startsWith(y[0])||y[0].startsWith(x[0]))&&
        (x[1].endsWith(y[1])||y[1].endsWith(x[1]));}
    if(overlap)throw Error('overlapping_target_rules');
  }
  return rules.map(r=>({...r}));
}
function validateService(s){
  if(!exact(s,'protocol,installationId,host,deviceName,expectedBuild,expectedModel'+(s&&'layout' in s?',layout':'')+(s&&'budgetScope' in s?',budgetScope':'')+(s&&'engineRecovery' in s?',engineRecovery':'')+(s&&'baseLimit' in s?',baseLimit':'')+(s&&'targets' in s?',targets':'')+(s&&'workerSlot' in s?',workerSlot':''))||
    ('layout' in s&&!['single-worker-v1','diagnostic-pair-v1'].includes(s.layout))||
    ('budgetScope' in s&&(!id(s.budgetScope)||s.layout!=='single-worker-v1'))||
    ('workerSlot' in s&&(!s.budgetScope||!['A','B'].includes(s.workerSlot)))||
    ('baseLimit' in s&&(!s.budgetScope||![100,200,null].includes(s.baseLimit)))||
    ('engineRecovery' in s&&(!s.budgetScope||!['auto','pause'].includes(s.engineRecovery)))||s.protocol!==2||!id(s.installationId)||
    typeof s.host!=='string'||s.host.length>253||!s.host.includes('.')||
    !s.host.split('.').every(x=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x))||
    typeof s.deviceName!=='string'||!s.deviceName.length||s.deviceName.length>64||
    typeof s.expectedBuild!=='string'||!/^\d{1,10}$/.test(s.expectedBuild)||
    typeof s.expectedModel!=='string'||!s.expectedModel.length||s.expectedModel.length>64)throw Error('invalid_service');
  targetRules(s);
  if(s.targets&&(!s.budgetScope||s.layout!=='single-worker-v1'))throw Error('targets_require_continuous_service');
  return s;
}
function validateTask(t){
  if(t?.profile==='continuous-v1'){
    if(!integer(t.sequence)||t.sequence<1||Number(/-(\d+)$/.exec(t.runId)?.[1])!==t.sequence||t.kind==='probe'||
      !(t.durationMs===null||integer(t.durationMs)&&t.durationMs<=86400000)||
      (t.kind==='execute'&&!(t.maxAttempts===null||integer(t.maxAttempts)&&t.maxAttempts<=100)))throw Error('invalid_continuous_task');
    const n={...t,profile:'long-v1',durationMs:t.durationMs??86400000};delete n.sequence;
    if(t.kind==='execute')n.maxAttempts=t.maxAttempts??100;validateTask(n);return t;
  }
  const active=t?.kind==='execute';
  const extended=t?.profile==='long-v1';
  const keys='runId,kind,delayMs,startGraceMs,waitTargetMs,durationMs'+(active?',maxAttempts,referenceMs,tailMs':'')+
    (t&&'profile' in t?',profile':'');
  if(!exact(t,keys)||!id(t.runId)||
    !['observe','probe','execute'].includes(t.kind)||!['delayMs','startGraceMs','waitTargetMs','durationMs'].every(k=>integer(t[k]))||
    t.delayMs>86400000||t.startGraceMs<PERIOD||t.startGraceMs>1800000||
    ('profile' in t&&(!extended||t.kind==='probe'))||
    (t.kind!=='probe'&&(t.durationMs<5000||t.durationMs>(extended?86400000:900000)||
      (extended?t.waitTargetMs!==0:t.waitTargetMs<1000||t.waitTargetMs>300000||t.waitTargetMs+t.durationMs>1200000)))||
    (t.kind==='probe'&&(t.waitTargetMs!==0||t.durationMs!==PERIOD)))throw Error('invalid_task');
  if(active&&(!['maxAttempts','referenceMs','tailMs'].every(k=>integer(t[k]))||
    t.maxAttempts<1||t.maxAttempts>(extended?schedule.longMaxAttempts:schedule.finiteMaxAttempts)||
    t.referenceMs<60000||t.tailMs<60000||
    t.referenceMs+t.tailMs>=t.durationMs))throw Error('invalid_action_limits');
  return t;
}
function bindingFor(s,t,now){
  if(s.targets&&t.profile!=='continuous-v1')throw Error('targets_require_continuous_task');
  const end=t.durationMs===null?null:now+t.waitTargetMs+t.durationMs;
  return {enabled:true,runId:t.runId,mode:t.kind==='execute'?'execute':'observe',host:s.host,deviceName:s.deviceName,...(s.targets?{targets:copy(s.targets)}:{}),
    ...(t.profile?{profile:t.profile}:{}),...(t.profile==='continuous-v1'?{budgetScope:s.budgetScope,...(s.baseLimit!==undefined?{baseLimit:s.baseLimit}:{}),...(s.engineRecovery?{engineRecovery:s.engineRecovery}:{})}:{}),
    expectedBuild:s.expectedBuild,expectedModel:s.expectedModel,notBeforeMs:now,
    latestStartMs:Math.min(now+PERIOD,end===null?Number.MAX_SAFE_INTEGER:end-1),expiresMs:end,durationMs:t.durationMs,
    waitTargetMs:t.waitTargetMs,referenceMs:t.referenceMs??0,tailMs:t.tailMs??0,maxAttempts:t.kind==='execute'?t.maxAttempts:0,diagnostic:null};
}
function ledgerService(s,j){
  // Closed historical jobs retain their original authorized base limit.
  if(j.phase!=='finished'||j.task.profile!=='continuous-v1')return s;
  const old=j.binding?.baseLimit;
  if(allowance.limitRank(old)>allowance.limitRank(s.baseLimit))throw Error('historical_base_limit_exceeds_service');
  const prior={...s};delete prior.baseLimit;if(old!==undefined)prior.baseLimit=old;
  delete prior.targets;if(j.binding?.targets)prior.targets=copy(j.binding.targets);return prior;
}
function validateLedger(state,s){
  if(s.budgetScope){allowance.grants(state.grants);if(!integer(state.runSequence))throw Error('invalid_run_sequence');}
  if(state.retireJob){const j=state.retireJob;
    if(!exact(j,'runId,resultKey,generation,fromAction,toAction')||!id(j.runId)||
      !integer(j.fromAction)||!integer(j.toAction)||j.fromAction<1||j.toAction-j.fromAction>123||
      (j.resultKey===null?j.generation!==null:!integer(j.generation)||j.resultKey!==owner.key(j.generation,'state')))
      throw Error('invalid_retirement_record');
  }
  if(!Array.isArray(state.history)||state.history.length>16)throw Error('invalid_job_ledger');
  const records=[state.current,...state.history].filter(x=>x!==null),ids=new Set();
  for(const j of records){
    validateTask(j.task);
    if(ids.has(j.task.runId)||!['pending','running','stopping','cancelled','expired','finished'].includes(j.phase)||
      ![j.receivedMs,j.notBeforeMs,j.startByMs].every(integer)||j.notBeforeMs!==j.receivedMs+j.task.delayMs||
      j.startByMs!==j.notBeforeMs+j.task.startGraceMs)throw Error('invalid_job_ledger');
    ids.add(j.task.runId);
    if(j.binding!==null&&(!integer(j.startedMs)||j.task.kind==='probe'||
      canonical(j.binding)!==canonical(bindingFor(ledgerService(s,j),j.task,j.startedMs))))throw Error('invalid_saved_binding');
    if(['pending','expired'].includes(j.phase)&&(j.binding!==null||j.probeAtMs!==null))throw Error('invalid_pending_job');
    if(['running','stopping','finished'].includes(j.phase)&&
      (!integer(j.startedMs)||j.startedMs<j.notBeforeMs||j.startedMs>j.startByMs||
       (j.task.kind!=='probe'&&j.binding===null)||
       (j.task.kind==='probe'&&j.probeAtMs!==Math.floor(j.startedMs/PERIOD)*PERIOD+5000)))throw Error('invalid_started_job');
  }
}
function context(s,o){
  validateService(s);
  if(!/^[a-f0-9]{64}$/.test(o.codeId)||!ownerIdentity(o.sessionId)||!integer(o.now()))throw Error('invalid_job_context');
  const prefix='vidhub-jobs-v2-'+(s.budgetScope||s.installationId);
  // Separate one-shot generations serialize control/admission across JSCs. No
  // expiring lock, blanket reset or automatic reuse of an interrupted claim.
  const map=k=>prefix+k.slice(owner.PREFIX.length);
  const store={read:k=>o.read(map(k)),write:(k,v)=>o.write(v,map(k))};
  const key=(run,suffix)=>prefix+'-'+run+'-'+suffix;
  const put=(k,v)=>{if(o.write(v,k)!==true||o.read(k)!==v)throw Error('job_write_unconfirmed');};
  const peek=()=>owner.head(store);
  function head(h=peek()){
    const previous=h.state?JSON.parse(h.state.service):null;
    const priorService=previous?{...previous}:null;
    if(priorService&&previous.installationId!==s.installationId){
      delete priorService.targets;if(s.targets)priorService.targets=copy(s.targets);
      delete priorService.workerSlot;if(s.workerSlot!==undefined)priorService.workerSlot=s.workerSlot;
    }
    const upgrade=!!(s.budgetScope&&previous?.budgetScope===s.budgetScope&&
      allowance.limitRank(s.baseLimit)>=allowance.limitRank(previous.baseLimit)&&
      canonical({...priorService,installationId:s.installationId,...('baseLimit' in s?{baseLimit:s.baseLimit}:{})})===canonical(s)&&
      (!h.state.current||['finished','cancelled','expired'].includes(h.state.current.phase)));
    if(h.state&&((!upgrade&&(h.state.codeId!==o.codeId||h.state.service!==canonical(s)))||!integer(h.state.clockMs)||
      o.now()<h.state.clockMs))throw Error('job_service_or_clock_changed');
    if(h.state)validateLedger(h.state,s);
    return h;
  }
  function cleanup(h){
    const j=h.state?.retireJob;if(!j)return;
    const del=k=>{if(store.read(owner.HEAD)!==h.raw)throw Error('control_retention_head_changed');
      if(o.read(k)!==null&&(o.write(null,k)!==true||o.read(k)!==null))throw Error('control_retention_failed');};
    if(j.resultKey){const raw=o.read(j.resultKey);
      if(raw!==null){const old=owner.parse(raw);
        if(old.runId!==j.runId||!old.terminal||!old.closed)throw Error('retired_job_mismatch');
        if(owner.head({read:o.read},false).state?.generation===old.generation)throw Error('cannot_retire_current_head');
      }
      for(let i=j.fromAction;i<=j.toAction;i++)del(owner.pageKey(j.runId,i));
      for(let g=Math.max(0,j.generation-2);g<=j.generation;g++){
        const raw=o.read(owner.key(g,'state'));
        if(raw!==null&&owner.parse(raw).runId!==j.runId)continue;
        for(const suffix of ['state','race','door'])del(owner.key(g,suffix));
      }
    }
    for(const suffix of ['spec','cancel'])del(key(j.runId,suffix));
    for(const suffix of ['root','stop','observe'])del(owner.PREFIX+'-'+j.runId+'-'+suffix);
  }
  function transaction(fn){
    const h=head();if(s.budgetScope)cleanup(h);
    const state=h.state?copy(h.state):{current:null,history:[],...(s.budgetScope?{runSequence:0,grants:{version:1,sequence:0,entries:[]}}:{})};
    const next=fn(state); // All validation before consuming a one-shot claim.
    const claimed=owner.begin(store,h,s.installationId,o.sessionId,o.codeId,header=>({
      ...header,closed:true,terminal:true,service:canonical(s),clockMs:o.now(),current:next.current,history:next.history,...(s.budgetScope?{runSequence:next.runSequence,grants:next.grants,retireJob:next.retireJob??null}:{})}));
    if(!claimed.accepted)throw Error('job_control_busy');
    if(next.current?.task.profile==='long-v1'&&claimed.state.generation>=2){
      const k=owner.key(claimed.state.generation-2,'state'),raw=store.read(k);
      if(raw!==null){const prior=owner.parse(raw);
        if(prior.retired!==true&&(!prior.closed||!prior.terminal||prior.runId!==s.installationId||prior.codeId!==o.codeId))
          throw Error('control_retention_mismatch');
        const small=JSON.stringify({version:1,retired:true,generation:claimed.state.generation-2,
          runId:s.installationId,copiedInto:claimed.state.generation});
        if(store.read(owner.HEAD)!==claimed.header||store.write(k,small)!==true||store.read(k)!==small)
          throw Error('control_retention_failed');
      }
    }
    if(s.budgetScope&&claimed.state.generation>=2){
      for(const suffix of ['state','race','door']){const k=owner.key(claimed.state.generation-2,suffix);
        if(store.read(owner.HEAD)!==claimed.header||store.write(k,null)!==true||store.read(k)!==null)throw Error('control_retention_failed');}
    }
    if(s.budgetScope)cleanup({raw:claimed.header,state:claimed.state});
    return claimed.state;
  }
  let cachedHeader=null,cachedGrants=null;
  function readGrants(){const revision=store.read(owner.HEAD);
    if(revision!==cachedHeader||cachedGrants===null){const h=head();cachedHeader=h.raw;cachedGrants=h.state?.grants;allowance.grants(cachedGrants);}
    return cachedGrants;
  }
  return {head,peek,rawHead:()=>store.read(owner.HEAD),transaction,key,put,readGrants};
}
function ownerIdentity(x){return typeof x==='string'&&/^[A-Za-z0-9-]{1,80}$/.test(x);}
function stopKey(run){return owner.PREFIX+'-'+run+'-stop';}
function runtimeState(o,j,details=true){
  if(j.resultKey){
    const s=owner.parse(o.read(j.resultKey));
    if(s.runId!==j.task.runId||(s.codeId!==o.codeId&&!s.continuous)||!s.closed||!s.terminal||
      canonical(JSON.parse(s.binding))!==canonical(j.binding))throw Error('job_saved_result_mismatch');
    return details?owner.hydrate({read:o.read},s):s;
  }
  const h=owner.head({read:o.read},details);
  if(!h.state||h.state.runId!==j.task.runId)return null;
  if((h.state.codeId!==o.codeId&&!(h.state.continuous&&h.state.closed&&h.state.terminal))||canonical(JSON.parse(h.state.binding))!==canonical(j.binding))throw Error('job_runtime_mismatch');
  if(o.read(owner.HEAD)!==h.raw)throw Error('job_runtime_head_changed');
  return h.state;
}
function status(s,o,runId=null,details=true){
  const c=context(s,o);
  return statusAt(c,c.head(),o,runId,details);
}
function statusAt(c,h,o,runId,details){
  const j=h.state?.current;
  const picked=runId&&j?.task.runId!==runId?h.state?.history.find(x=>x.task.runId===runId):j;
  if(!picked)return {status:runId?'unknown_job':'idle',job:null};
  const result=copy(picked);
  if(result.phase==='pending'&&o.now()>result.startByMs)result.phase='expired';
  let runtime=null;
  if(result.task.kind!=='probe'&&result.binding){
    runtime=runtimeState(o,result,details);
    if(runtime?.terminal&&runtime.closed){result.phase='finished';result.reason=runtime.reason;
      result.resultKey=owner.key(runtime.generation,'state');}
  }
  if(result.task.kind==='probe'&&result.probeAtMs!==null&&o.now()>result.probeAtMs+112000&&
    ['running','stopping'].includes(result.phase)){
    const a=o.read(c.key(result.task.runId,'done-a')),b=o.read(c.key(result.task.runId,'done-b'));
    result.phase='finished';result.reason=a==='probe_complete'&&b==='probe_complete'?'probe_records_ready':'probe_incomplete';
  }
  const health=runtime?owner.health(runtime,o.now()):null;
  if(health&&runtime.continuous?.allowance){
    health.quota=allowance.view(runtime.continuous.allowance,o.now());
    if(health.quota.remaining===0){
      health.actionsBlocked=true;
      if(['running','waiting_target','waiting_download','waiting_next_batch'].includes(health.state))health.state='quota_exhausted';
    }
  }
  const interrupted=health&&['interrupted','unresponsive','expired_awaiting_close'].includes(health.state);
  return {status:interrupted?'interrupted':result.phase,job:result,runtime,health,nowMs:o.now()};
}
const terminal=j=>['cancelled','expired','finished'].includes(j.phase);
function compactCompleted(s,o,c,h){
  const closed=[...(h.state?.history||[]),h.state?.current].filter(j=>['long-v1','continuous-v1'].includes(j?.task.profile)&&j.resultKey&&terminal(j));
  // Keep the four newest completed long-run payloads. Older task summaries and
  // non-reusable run IDs remain; pre-long-v1 and other installations are untouched.
  const pending=[];
  for(const j of closed.slice(0,-4)){
    const old=owner.parse(o.read(j.resultKey));
    if(old.runId!==j.task.runId||(old.codeId!==o.codeId&&!old.continuous)||!old.closed||!old.terminal||
      !integer(old.generation)||j.resultKey!==owner.key(old.generation,'state')||
      canonical(JSON.parse(old.binding))!==canonical(j.binding))throw Error('completed_retention_mismatch');
    const needsSummary=old.evidenceRetired!==true;
    if(!needsSummary&&old.pagesRetired===true)continue;
    const range=old.retiredPageRange??(old.continuous?[(old.continuous.actionGcThrough||0)+1,
      old.cancelledReservations===undefined?old.attemptsReserved:old.invocations]:[1,schedule.longMaxAttempts]);
    let summary=old;
    if(needsSummary){
      summary={evidenceRetired:true};
      if(old.continuous){summary.continuous={scope:old.continuous.scope};summary.retiredPageRange=range;}
      for(const key of ['version','generation','runId','codeId','binding','closed','terminal','reason','originMs',
        'samples','sessions','invocations','attemptsReserved','updatedMs'])summary[key]=old[key];
    }
    pending.push({summary,resultKey:j.resultKey,generation:old.generation,range,needsSummary});
  }
  if(!pending.length)return;
  let runtimeRaw;
  {
    const active=owner.head({read:o.read},false);
    if(pending.some(j=>j.generation===active.state?.generation))throw Error('cannot_retire_current_head');
    runtimeRaw=active.raw;
  }
  const headsMatch=()=>c.rawHead()===h.raw&&o.read(owner.HEAD)===runtimeRaw;
  function writeSummary(key,value){
    const raw=JSON.stringify(value);
    if(!headsMatch()||o.write(raw,key)!==true||o.read(key)!==raw)throw Error('completed_retention_failed');
  }
  for(const {summary,resultKey,range,needsSummary} of pending){
    if(needsSummary)writeSummary(resultKey,summary);
    // A retry can find any prefix of this range already absent.
    for(let i=range[0];i<=range[1];i++){
      const k=owner.pageKey(summary.runId,i);
      if(o.read(k)!==null&&(!headsMatch()||o.write(null,k)!==true||o.read(k)!==null))
        throw Error('evidence_retention_failed');
    }
    writeSummary(resultKey,{...summary,pagesRetired:true});
  }
}
function archive(state,j){state.history.push(j);if(state.history.length>16)state.history.shift();}
function submit(s,o,t,replaces=null){
  validateTask(t);
  if(!!s.budgetScope!==(t.profile==='continuous-v1'))throw Error('continuous_scope_profile_mismatch');
  if(s.layout==='single-worker-v1'&&t.kind==='probe')throw Error('probe_requires_diagnostic_layout');
  if(s.layout==='diagnostic-pair-v1'&&t.kind!=='probe')throw Error('diagnostic_layout_only');
  if(t.kind==='execute'&&o.capabilities?.actionsQualified!==true)throw Error('active_build_not_qualified');
  if(replaces!==null&&!id(replaces))throw Error('invalid_replacement');
  const c=context(s,o),prior=c.head().state,existing=[prior?.current,...(prior?.history||[])].find(j=>j?.task.runId===t.runId);
  const spec=canonical(t),saved=o.read(c.key(t.runId,'spec'));
  if(existing){
    if(canonical(existing.task)!==spec)throw Error('run_id_payload_changed');
    return {...status(s,o,t.runId),duplicate:true};
  }
  if(t.profile==='continuous-v1'){const previous=owner.head({read:o.read},false).state;
    if(previous?.continuous&&(previous.continuous.faultLocked||previous.continuous.scope!==s.budgetScope))throw Error('continuous_budget_locked_or_scope_changed');}
  if(saved!==null)throw Error('run_id_retired_or_submission_unconfirmed');
  if(o.read(owner.PREFIX+'-'+t.runId+'-root')!==null)throw Error('run_id_already_used_by_runtime');
  // A committed head is the only admission source. A failed spec write poisons
  // this ID; never retry it as a fresh task and silently move its time window.
  const now=o.now();
  const next=c.transaction(state=>{
    if(s.budgetScope){if(t.sequence!==state.runSequence+1)throw Error('run_sequence_mismatch');state.runSequence=t.sequence;}
    let old=state.current;
    if(old){
      old=status(s,o,old.task.runId).job;
      if(replaces!==null){
        if(old.task.runId!==replaces||!['pending','expired'].includes(old.phase)||old.binding!==null)
          throw Error('only_pending_job_can_be_replaced');
        old.phase='cancelled';old.reason='rescheduled';
      }else if(!terminal(old))throw Error('previous_job_not_finished');
      archive(state,old);
      if(s.budgetScope&&state.history.length===16&&prior?.history?.length===16){
        const retired=prior.history[0],raw=retired.resultKey?o.read(retired.resultKey):null,r=raw?owner.parse(raw):null;
        state.retireJob={runId:retired.task.runId,resultKey:retired.resultKey??null,
          generation:r?.generation??null,fromAction:r?.retiredPageRange?.[0]??(r?.continuous?.actionGcThrough??0)+1,
          toAction:r?.retiredPageRange?.[1]??(r?.cancelledReservations===undefined?r?.attemptsReserved:r?.invocations)??0};
      }
    }else if(replaces!==null)throw Error('replacement_job_missing');
    state.current={task:copy(t),receivedMs:now,notBeforeMs:now+t.delayMs,startByMs:now+t.delayMs+t.startGraceMs,
      phase:'pending',binding:null,probeAtMs:null,reason:null};return state;
  });
  c.put(c.key(t.runId,'spec'),spec);
  return {status:'pending',job:next.current,duplicate:false,received:true,started:false};
}
function cancel(s,o,runId){
  if(!id(runId))throw Error('invalid_run_id');
  const c=context(s,o),view=status(s,o,runId);
  if(!view.job)throw Error('unknown_job');
  if(terminal(view.job))return {...view,alreadyClosed:true,closureVerified:true};
  // Stop is monotonic. Even if the following ledger commit fails, no reset is
  // allowed; a worker sees the flag on its next check.
  c.put(stopKey(runId),'set');c.put(c.key(runId,'cancel'),'set');
  c.transaction(state=>{
    if(state.current?.task.runId!==runId)throw Error('job_changed');
    const j=state.current;
    j.phase=j.phase==='pending'?'cancelled':'stopping';j.reason='operator_stop';return state;
  });
  const result=status(s,o,runId);
  return {...result,closureVerified:result.status==='cancelled'||result.status==='finished'};
}
function admit(s,o,role){
  if(!['worker','peer'].includes(role))throw Error('invalid_role');
  const c=context(s,o);
  let h=c.peek();
  if(s.budgetScope&&role==='worker'&&h.state){
    const previous=JSON.parse(h.state.service);
    if(previous?.budgetScope===s.budgetScope&&previous.installationId!==s.installationId){
      validateService(previous);
      if(previous.installationId!==h.value.runId)throw Error('head_state_mismatch');
      return {reason:'standby'};
    }
  }
  const current=c.head(h).state?.current;
  if(!current||terminal(current))return {reason:'idle'};
  if(current.task.kind!=='probe'&&role==='peer')return {reason:'idle'};
  function currentHead(){
    if(c.rawHead()!==h.raw)h=c.head();
    return h;
  }
  const view=statusAt(c,currentHead(),o,null,false),j=view.job,now=o.now();
  if(!j||terminal({...j,phase:view.status})){
    if(j&&view.runtime?.closed&&view.runtime.terminal&&!terminal(current))complete(s,o,j.task.runId,view.runtime.reason);
    return {reason:'idle'};
  }
  if(j.task.kind!=='probe'&&role==='peer')return {reason:'idle'};
  if(['long-v1','continuous-v1'].includes(j.task.profile)&&role==='worker')compactCompleted(s,o,c,currentHead());
  if(j.task.kind==='execute'&&o.capabilities?.actionsQualified!==true)return {reason:'active_build_not_qualified'};
  if(j.phase==='stopping')return {job:j,reason:'stopping'};
  if(now<j.notBeforeMs)return {reason:'waiting'};
  if(j.phase!=='pending')return {job:j};
  if(j.task.kind==='probe'&&now%PERIOD>1500)return {reason:'probe_waiting_boundary'};
  const next=c.transaction(state=>{
    if(state.current?.task.runId!==j.task.runId||state.current.phase!=='pending')throw Error('job_changed');
    if(o.read(c.key(j.task.runId,'cancel'))!==null)throw Error('job_cancelled');
    const x=state.current;x.phase='running';x.startedMs=now;
    if(x.task.kind!=='probe'){
      x.binding=bindingFor(s,x.task,now);
    }else x.probeAtMs=Math.floor(now/PERIOD)*PERIOD+5000;
    return state;
  });
  return {job:next.current};
}
function complete(s,o,runId,reason){
  const c=context(s,o);
  const state=c.transaction(state=>{
    if(state.current?.task.runId!==runId)throw Error('job_changed');
    if(state.current.task.kind!=='probe'){
      const h=owner.head({read:o.read});
      if(h.state?.runId===runId){
        if(!h.state.closed||!h.state.terminal)throw Error('worker_not_closed');
        state.current.resultKey=owner.key(h.state.generation,'state');
      }else if(reason!=='operator_stop')throw Error('worker_result_missing');
    }
    state.current.phase='finished';state.current.reason=reason;state.current.endedMs=o.now();return state;
  });
  if(['long-v1','continuous-v1'].includes(state.current.task.profile))compactCompleted(s,o,c,c.head());
  return state;
}
// expectedBuild remains an immutable baseline in saved bindings. An application
// update is not a device change; never rewrite job/grant identities to match it.
function checkEnvironment(s,e){
  const build=e&&String(e['surge-build']);
  if(!e||e.system!=='tvOS'||e['device-model']!==s.expectedModel||
    !/^[1-9][0-9]{0,9}$/.test(build)||!/^[1-9][0-9]{0,9}$/.test(s.expectedBuild)||
    Number(build)<Number(s.expectedBuild))throw Error('wrong_tv_environment');
  return build;
}
function control(q,o){
  if(!exact(q,'requestId,operation,service,codeId,task,runId,replaces')||!/^[a-f0-9]{32}$/.test(q.requestId)||
    !['submit','status','cancel','export','topup'].includes(q.operation)||q.codeId!==o.codeId)throw Error('invalid_job_request');
  const s=validateService(q.service);let result;
  checkEnvironment(s,o.environment);
  if(o.scriptType!=='generic')throw Error('wrong_tv_environment');
  if(q.operation==='topup'){
    if(q.runId!==null||q.replaces!==null)throw Error('invalid_topup_request');
    result=topup(s,o,q.task);
  }else if(q.operation==='submit'){
    if(q.runId!==null)throw Error('invalid_job_request');result=submit(s,o,q.task,q.replaces);
  }else{
    if(q.task!==null||q.replaces!==null||(q.runId!==null&&!id(q.runId)))throw Error('invalid_job_request');
    result=q.operation==='cancel'?cancel(s,o,q.runId):status(s,o,q.runId,q.operation==='export');
    if(q.operation==='export'&&result.job?.task.kind==='probe'){
      result.reports=[];
      for(let i=0;i<12;i++)for(const role of ['a','b']){
        const raw=o.read('vidhub-own-probe-'+result.job.task.runId+'-r'+i+'-'+role);
        if(raw!==null){const r=owner.parse(raw,8192);
          if(r.runId!==result.job.task.runId||r.round!==i||r.role!==role)throw Error('probe_record_mismatch');
          result.reports.push(r);}
      }
    }
    if(q.operation==='status'&&result.runtime){const r=result.runtime;
      result.runtime={runId:r.runId,closed:r.closed,terminal:r.terminal,reason:r.reason,samples:r.samples,
        sessions:r.sessions,originMs:r.originMs,invocations:r.invocations,attemptsReserved:r.attemptsReserved,
        cancelledReservations:r.cancelledReservations??0,lastDispatchCancellation:r.dispatchCancellations?.at(-1)??null,
        updatedMs:r.updatedMs,...(r.continuous?.allowance?{allowance:allowance.view(r.continuous.allowance,o.now()),faultLocked:r.continuous.faultLocked}:{}),
        ...(r.evidenceRetired?{evidenceRetired:true}:{})};}
  }
  if(s.budgetScope)result.grants=context(s,o).head().state?.grants??{version:1,sequence:0,entries:[]};
  return {requestId:q.requestId,operation:q.operation,...result};
}
function topup(s,o,g){
  if(!s.budgetScope||o.capabilities?.actionsQualified!==true)throw Error('continuous_topup_unavailable');
  if(!exact(g,'id,sequence,count,issuedMs,expiresMs'))throw Error('invalid_topup');
  allowance.grants({version:1,sequence:g.sequence,entries:[g]});
  const c=context(s,o),prior=c.head().state;
  if(!prior?.current||prior.current.task.kind!=='execute')throw Error('no_active_continuous_job');
  const existing=prior.grants.entries.find(x=>x.id===g.id);
  if(existing){if(canonical(existing)!==canonical(g))throw Error('grant_id_payload_changed');
    return {status:'grant_received',duplicate:true,grant:existing};}
  const now=o.now(),live=status(s,o,null,false);
  if(!['running','interrupted'].includes(live.status)||live.runtime?.terminal||live.runtime?.continuous?.faultLocked)
    throw Error('topup_cannot_enable_or_unlock');
  if(now<g.issuedMs||now-g.issuedMs>300000||now>=g.expiresMs)throw Error('topup_request_expired');
  const next=c.transaction(state=>{
    if(g.sequence!==state.grants.sequence+1)throw Error('grant_sequence_mismatch');
    const entries=state.grants.entries.filter(x=>x.expiresMs>now);
    if(entries.length>=8)throw Error('active_grant_capacity');
    state.grants={version:1,sequence:g.sequence,entries:[...entries,copy(g)]};return state;
  });return {status:'grant_received',received:true,duplicate:false,grant:copy(g),grants:next.grants};
}
module.exports={MAX_TARGETS,targetRules,matchesTarget,topup,PERIOD,canonical,validateService,validateTask,context,status,submit,cancel,admit,complete,control,checkEnvironment};

};
__factories["src/autonomous/job-probe"]=function(module,exports,require){
// Store probe v2 candidate: twelve rounds inside two bounded configured sessions.
'use strict';
function start(job,role,o){
  if(!['a','b'].includes(role))throw Error('invalid_probe_role');
  const run=job.task.runId,anchor=job.probeAtMs,end=anchor+112000;
  let ended=false,round=0,last=o.now();
  function done(reason){if(!ended){ended=true;o.done(reason);}}
  function guard(fn){if(ended)return;try{
    const now=o.now();if(now<last||now>end){done('probe_clock_or_window');return;}last=now;
    if(o.cancelled()){done('operator_stop');return;}fn();
  }catch(_){done('probe_store_error');}}
  function schedule(fn,ms){o.schedule(()=>guard(fn),Math.max(1,ms));}
  function begin(){
    if(round===12){done('probe_complete');return;}
    const at=anchor+round*10000;
    if(o.now()<at){schedule(begin,at-o.now());return;}
    if(o.now()-at>1500){done('probe_missed_round');return;}
    const prefix='vidhub-own-probe-'+run+'-r'+round,key=prefix+'-'+role;
    if(o.read(key)!==null){done('probe_duplicate_role');return;}
    const startMs=o.now(),ops=[],id=role+'-'+o.sessionId;let step=0,winner=false;
    function finish(){
      const report={version:1,runId:run,round,role,sessionId:o.sessionId,startMs,endMs:o.now(),winner,ops};
      if(o.write(JSON.stringify(report),key)!==true)throw Error('report_write_failed');
      round++;schedule(begin,1);
    }
    function next(){
      if(o.now()-startMs>2000){done('probe_round_timeout');return;}
      let value;
      if(step===0&&o.write(id,prefix+'-race')!==true)throw Error('store_write_failed');
      if(step===1){value=o.read(prefix+'-door');if(value!==null){ops.push([o.now(),step,value]);finish();return;}}
      if(step===2&&o.write('closed',prefix+'-door')!==true)throw Error('store_write_failed');
      if(step===3){value=o.read(prefix+'-race');winner=value===id;}
      ops.push([o.now(),step,value===undefined?null:value]);step++;
      if(step===4){finish();return;}
      schedule(next,10+((round+(role==='a'?step:3-step))%3)*10);
    }
    next();
  }
  guard(begin);
}
module.exports={start};

};
__factories["src/autonomous/job-service"]=function(module,exports,require){
// Job service v2 extension: configured timers own sampling and bounded actions; control is store-only.
'use strict';
const jobs=require('./jobs'),runtime=require('./runtime'),probe=require('./job-probe'),owner=require('./ownership');
function dispatch(service,role,o){
  const s=jobs.validateService(service),began=o.now();let ended=false;
  const done=result=>{if(!ended){ended=true;o.done(result);}};
  const c=jobs.context(s,o);
  function attempt(){
    if(ended)return;
    let admitted;
    try{admitted=jobs.admit(s,o,role);}catch(e){
      if(['job_control_busy','parent_changed_during_claim','job_changed'].includes(e.message)&&o.now()-began<1200){
        o.schedule(attempt,50);return;}
      done({reason:e.message});return;
    }
    const j=admitted.job;if(!j){done({reason:admitted.reason,quiet:true});return;}
    if(j.task.kind!=='probe'){
      if(role!=='worker'){done({reason:'idle',quiet:true});return;}
      o.setBinding(j.binding);
      try{runtime.start({binding:j.binding,codeId:o.codeId,sessionId:o.sessionId,capabilities:o.capabilities??{actionsQualified:false},surgeBuild:o.surgeBuild,
        now:o.now,schedule:o.schedule,readGrants:c.readGrants,readStore:o.read,writeStore:o.write,api:o.api,done:result=>{
          try{
            const h=owner.head({read:o.read});
            if(h.state?.runId===j.task.runId&&h.state.closed&&h.state.terminal){
              jobs.complete(s,o,j.task.runId,h.state.reason);
            }else if(result.reason==='stop_flag')jobs.complete(s,o,j.task.runId,'operator_stop');
          }catch(_){/* Keep the runtime evidence; never infer closure from a failed ledger write. */}
          done(result);
        }});
      }catch(e){done({reason:e.message});}
      return;
    }
    const actor=role==='worker'?'a':'b',actorKey=c.key(j.task.runId,'actor-'+actor);
    // One-shot admission per role protects against duplicate cron invocations.
    if(o.read(actorKey)!==null){done({reason:'probe_role_already_started',quiet:true});return;}
    const roleStore={read:k=>o.read(c.key(j.task.runId+'-'+actor,k.slice(owner.PREFIX.length+1))),
      write:(k,v)=>o.write(v,c.key(j.task.runId+'-'+actor,k.slice(owner.PREFIX.length+1)))};
    try{
      if(!owner.claim(roleStore,0,o.sessionId)){done({reason:'probe_role_busy'});return;}
      c.put(actorKey,o.sessionId);
      probe.start(j,actor,{...o,cancelled:()=>o.read(c.key(j.task.runId,'cancel'))!==null,done:reason=>{
        try{
          c.put(c.key(j.task.runId,'done-'+actor),reason);
          const a=o.read(c.key(j.task.runId,'done-a')),b=o.read(c.key(j.task.runId,'done-b'));
          if(a!==null&&b!==null)jobs.complete(s,o,j.task.runId,a==='probe_complete'&&b==='probe_complete'?
            'probe_records_ready':'probe_incomplete');
        }catch(_){/* Missing completion remains visible and blocks automatic replacement. */}
        done({reason});
      }});
    }catch(e){done({reason:e.message});}
  }
  attempt();
}
module.exports={dispatch};

};
(function(){
  'use strict';
  let finished=false;
  function done(result){if(!finished){finished=true;console.log('VIDHUB_AUTONOMOUS '+JSON.stringify(result));$done();}}
  try{
    if(typeof $argument!=='string'||$argument.length>8192)throw Error('invalid_argument');
    const envelope=JSON.parse(decodeURIComponent($argument));
    if(envelope&&Object.keys(envelope).sort().join()==='operation,service'&&envelope.operation==='service'){
      const s=__require('src/autonomous/jobs').validateService(envelope.service);
      const surgeBuild=__require('src/autonomous/jobs').checkEnvironment(s,
        typeof $environment==='object'?$environment:null);
      const worker=s.workerSlot==='B'?'vidhub-job-worker-b':'vidhub-job-worker';
      const role=$script.name===worker?'worker':$script.name==='vidhub-job-peer'?'peer':null;
      if(!role||$script.type!=='cron'||typeof $trigger!=='undefined'||typeof $cronexp!=='string'||
        $cronexp!==__require('src/autonomous/schedule').cron)throw Error('configured_timer_required');
      // Core module defaults need the fixed target before the runtime is loaded.
      __binding=s;
      __require('src/core/target-scope').configure({host:s.host,port:443,deviceName:s.deviceName});
      __require('src/autonomous/job-service').dispatch(s,role,{codeId:__codeId,sessionId:$script.sessionID,capabilities:__capabilities,surgeBuild,
        now:()=>Date.now(),schedule:(fn,ms)=>setTimeout(fn,ms),read:k=>$persistentStore.read(k),
        write:(v,k)=>$persistentStore.write(v,k),setBinding:b=>{__binding=b;},
        api:(method,path,body,cb)=>{
          const read=method==='GET'&&path==='/v1/requests/active'&&body===null;
          const kill=__capabilities.actionsQualified===true&&__binding.mode==='execute'&&method==='POST'&&
            path==='/v1/requests/kill'&&body&&Object.keys(body).join()==='id'&&Number.isSafeInteger(body.id)&&body.id>=0;
          if(!read&&!kill)throw Error('api_not_allowed');
          $httpAPI(method,path,body,cb);
        },done:result=>{if(result.quiet){if(!finished){finished=true;$done();}}else done(result);}});
      return;
    }
    if(!envelope||Object.keys(envelope).sort().join()!=='binding,operation')throw Error('invalid_envelope');
    const b=envelope.binding;
    if(!b||b.enabled!==true){done({reason:'disabled'});return;}
    __binding=b;
    __require('src/core/target-scope').configure({host:b.host,port:443,deviceName:b.deviceName});
    if(typeof $environment!=='object'||$environment.system!=='tvOS'||
      String($environment['surge-build'])!==b.expectedBuild||$environment['device-model']!==b.expectedModel||
      typeof $script!=='object'||typeof $script.sessionID!=='string')throw Error('wrong_tv_environment');
    const op=envelope.operation;
    if(op==='worker'){
      if($script.type!=='cron'||$script.name!=='vidhub-autonomous-worker'||
        typeof $trigger!=='undefined'||typeof $cronexp!=='string'||$cronexp!==__require('src/autonomous/schedule').cron)
        throw Error('configured_timer_required');
      __require('src/autonomous/runtime').start({binding:b,codeId:__codeId,sessionId:$script.sessionID,
        capabilities:__capabilities,now:()=>Date.now(),schedule:(fn,ms)=>setTimeout(fn,ms),
        readStore:k=>$persistentStore.read(k),writeStore:(v,k)=>$persistentStore.write(v,k),
        api:(method,path,body,cb)=>{
          const read=method==='GET'&&path==='/v1/requests/active'&&body===null;
          const kill=__capabilities.actionsQualified&&b.mode!=='observe'&&method==='POST'&&
            path==='/v1/requests/kill'&&body&&Object.keys(body).join()==='id'&&Number.isSafeInteger(body.id)&&body.id>=0;
          if(!read&&!kill)throw Error('api_not_allowed');$httpAPI(method,path,body,cb);
        },done});
    }else{
      __require('src/autonomous/runtime').validate(b);
      const owner=__require('src/autonomous/ownership');
      if($script.type!=='generic'||$script.name!=='vidhub-autonomous-'+op||!['read','stop','observe'].includes(op))
        throw Error('configured_control_required');
      const head=owner.head({read:k=>$persistentStore.read(k)});
      if(!head.state||head.state.runId!==b.runId||
        (head.state.codeId!==__codeId&&op==='read')){done({reason:'no_matching_run'});return;}
      if(op==='read'){done({state:head.state,nowMs:Date.now()});return;}
      const key=owner.PREFIX+'-'+b.runId+'-'+op;
      if($persistentStore.read(key)===null&&$persistentStore.write('set',key)!==true)throw Error('control_write_failed');
      done({signalSet:true,operation:op,runId:b.runId});
    }
  }catch(e){done({reason:e&&/^[a-z_]{1,80}$/.test(e.message)?e.message:'invalid_configuration_or_runtime'});}
}());

}());
